# G15a — báo cáo 06/11/2026

Cập nhật **G15aFU: GO** cho việc xuất dữ liệu đã qua cổng P0, BENCHES_V2 và API thuần G15a. Chi tiết kiểm lại và giới hạn nằm ở phần G15aFU cuối báo cáo; phần G15a PARTIAL dưới đây giữ nguyên để lưu lịch sử hai lỗi đã được host sửa.

Kết quả: **PARTIAL**. Đã làm bộ kiểm tra/sinh D7 qua local adapter, bốn module thuần `geo/objects/schedule/street`, test hermetic và schema/handoff. Không xuất bảng hoặc BENCHES_V2 chứa tọa độ vi phạm. G15b/c/d chưa được dùng lượt này như một dependency data đã đạt.

Dispatch trong hộp là root snapshot đã ghi HEAD riêng trong `/work/evidence/g15a/dispatch.json` (host ghi noibo 4ab4609f). Có tag base; không có nhánh noibo/lịch sử để đoán lại. Đọc primer trước, COMMON/CONTRACT/SOURCE_NOTES/defaults/SPEC và các JSON được chỉ định; không chạy host tools, không dùng mạng, browser, tác tử con hay cài gói. Input manifest và 17 REQUIRES đạt; bằng chứng ở `/work/evidence/g15a/inputs.log`, `requires.log`, `dispatch.json`.

## Hai lỗi bắt buộc dừng dữ liệu

| ID | Phát hiện trên dispatch hiện tại | Bằng chứng |
|---|---|---|
| `obj.bench.k6.02` | Footprint ghế tại (483.81,-852.58), yaw .22 đi vào nhà RB index10443. Một mẫu footprint (482.665281,-852.887602) có signed distance -0.285031 m, thay vì ngoài pad .15 m | placement_probe.log; geometry_hashes.json; generation_1.json |
| `stop.k3.ho_tam_bac` | Halt (-760.99,223.05) cách node6 (-769.356468,228.202429), degree3, chỉ9.825747 m. Giao Quang Trung / Ký Con, yêu cầu >=22 m | placement_probe.log; generation_1.json |

`buildings_real.js` khác hash cache P0; mapdata/roadgraph/xsection giữ hash. Lỗi junction có ở đồ thị hiện tại; D7 tự kiểm dùng một phép tìm junction đơn giản hơn. Không lấy báo cáo P0 “0 errors” thay cho kiểm đồ thị hiện tại. Không tái thêm Việt Tiệp/via, thêm phantom row, giảm pad hay dời ghế/điểm dừng. COMMON §7 và task mục2 yêu cầu dừng phần bị ảnh hưởng; host phải sửa/rerun P0 và pin lại input.

Đếm input vẫn đúng:23 stops duy nhất, memberships9/8/7,25 transit positions,151 object rows với các kind đúng52/30/20/10/8/4/2/1/23/1. DrivePath giải lại bằng graph hiện tại trùng centerline/ways nguồn, làn phải đúng chiều; mọi halt lệch <=0.005603 m. Các kiểm footprint/spacing/exclusion/sidewalk/disc/movement còn lại và55 fixed transit props (cả access/lamp bờ Bắc) không thêm violation. Details nằm trong generation_1.json; không phải bảng đã được publish.

## Phần đã xác minh độc lập

| Tuyến | Xe | Chu kỳ thực s | Drive m | Cruise m/s | Peak ramp lớn nhất m/s |
|---|---:|---:|---:|---:|---:|
|01|5|747.395833|4254.276962|7.497900|8.875185|
|02|6|896.875000|5088.129207|6.905010|8.337446|
|03|6|896.875000|4837.351763|6.391216|7.080886|

24 giờ game trên candidate giữ trong bộ nhớ:24.412 mẫu bus,17 canonical/9 tier thấp, không có lỗi tính toán hoặc departure/day-wrap. Tier thấp chỉ lọc indices0/2/4; route01 có gap60/60/30 phút game. Dwell đứng trước departure halt đầu, profile ramp4 s giữ đúng thời lượng, segment ngắn bị từ chối. `transit_diagnostics.{mjs,json,log}`, `transit_samples.json` lưu raw sample/hash và departure proofs. Đây là kiểm hàm thuần, không phải chứng minh lên xe online hoặc perf.

Đò A đủ5 điểm dài227.959454 m,87 s crossing /45 s dock, departure mỗi132 s,38 chuyến/boat/day. Design2.6 m/s và arc speed2.620224 được ghi riêng. Departure cuối21:20:12 game, cập21:37:40; sau đó moored tại bến vừa tới, không có departure gây crossing qua22:00. Tests bao phủ lần đầu05:00, lần cuối, closing và day-wrap; không snap rider. Không có B runtime.

Quote lấy fare/tea/tap từ G0; vending8/10/12k từ data inject; fuel chỉ validate location/class/km và trả phân quyền G9. purchaseEligibility là ranh giới duy nhất cho b/c, với vector key/ID/class/stop/pontoon/time/distance. Tự kiểm đã bổ sung ca class map sửa sai: container_tractor luôn bị từ chối; giữ bằng chứng assertion đỏ tại đúng module rồi12/12 xanh trong tractor_guard_red/green.log. zoneOf dùng nearest-seed duy nhất; street delegates đúng G0/seed, không tính pay/needs thêm. Request keys mua với reqId80 dài tối đa114, dưới128 của G20; chặn trên cho mọi151 object ID là118. Bốn module import được, không side effect live và mọi export function đóng băng.

16 legacy benches và toàn bộ `js/shared/benches.js` giữ byte BASE, indices/seat offsets/frozen rows như cũ. Template sinh flag được test riêng bằng44+22 fixture:82 site khi strict true;200 điểm off-parity, boundary/malformed, thêm block hai lần trùng byte. **Không có** BENCHES_V2 thật trong repo vì một hàng ghế nguồn bị chặn. Các bảng G0 và5 placeholder assertions cũng giữ BASE; không sửa `js/benches.js`.

## Kiểm tra và giới hạn

Lệnh/evidence chính dưới `/work/evidence/g15a/`:

| Lệnh | Kết quả |
|---|---|
| `node /work/attach/G15a-in/checks.mjs inputs` | PASS manifest |
| `node /work/attach/G15a-in/checks.mjs requires /work/repo` | PASS17/17 |
| Hai lần `node tools/v2/gen_world_rows.mjs --input /work/attach/G15a-in/d7` | STOP cùng hai ID; reports byte-identical; không publish |
| `node tools/v2/gen_world_rows.mjs --input /work/attach/G15a-in/d7 --check` | STOP placement; không được gọi là check sạch |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g15a_*.test.mjs` |12/12 PASS,0 skip; BASE thiếu đúng module đích, không lỗi dependency/test-file |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/*.test.mjs` | Cuối732:720 pass/3 fail/9 skip; BASE720:707 pass/3 fail/10 skip; không có tên lỗi mới. Lượt đầu729:717 pass/3 fail/9 skip được giữ làm lịch sử |
| `node /work/attach/G15a-in/checks.mjs provides /work/repo` |10/15 PASS; thiếu3 bench exports và2 data files vì gate |
| `node /work/attach/G15a-in/checks.mjs purity /work/repo` | PASS |
| `node tools/ci_brand_grep.mjs` | FAIL có sẵn, output trùng byte BASE:1 hit trong profile gốc và encoded map/building literals |
| `node /work/attach/G15a-in/checks.mjs brand /work/repo base` | PASS các tệp thay đổi |
| `node tools/waterbfs.mjs` |5/5 PASS trên map không sửa; ảnh debug trong evidence |
| `git diff --check` | PASS |

Các lỗi full suite đã có cùng tên trên BASE: `G3c stage rectangles: portrait gauges, four bracket labels, predictor and controls never overlap` (portrait-controls corner-1); `migration 220: public, twice, prefix isolation, origins, constraints, cascade and RLS`; cùng tên với `game`. Hai migration tests vẫn ghim danh sách cũ so với các migration đã nhập ở dispatch; không sửa ngoài phạm vi. Một skip G5a chuyển thành pass khi worktree BASE đã sẵn. Các skip còn lại do thiếu design/base packet thuộc gói khác, không coi là pass.

Kết quả cuối lưu tại `candidate_v2_complete.log` và `candidate_v2_complete_command.json`; `test_comparison.json` đối chiếu chính xác tên lỗi/skip với BASE và xác nhận12/12 ca mới đạt (trên BASE:11 lỗi đúng module đích,1 legacy guard đã đạt). `brand_complete.log` và `brand_complete_command.json` xác nhận lần scan cuối vẫn trùng byte BASE. Không đổi mã nguồn/test sau lượt kiểm cuối; chỉ cập nhật báo cáo bằng số thực tế.

Không chụp game hoặc chạy browser diag: task a cấm browser và chỉ làm pure/data; ảnh screenshot list rỗng. waterbfs là kiểm tĩnh thêm, không thay chứng cứ c/d. Không đo FPS/draw calls, không online boarding/movement proof, không claim renderer hay G5f. Không thay migration230, world_copy, sprite, boot/map, asset hoặc sibling paths.

Schema, các error/boarding vector, phép sinh north access, defaults và lệnh tái sinh: [G15_WORLD.md](v2/G15_WORLD.md). Tự kiểm bắt buộc theo từng A1–A6, contract, allowlist, flag-off và ảnh/diag: `/work/evidence/g15a/self_review.md`. Host tiếp theo sửa/rerun đúng P0; sau gate xanh mới publish rows/bench block, rerun toàn bộ acceptance và mở dependency cho b/c/d. Không push/deploy.

STATUS: PARTIAL: hai vi phạm đặt vật/nút giao buộc dừng xuất dữ liệu; REQUIRES đạt nhưng Provides/data acceptance chưa đạt.

## G15aFU — xuất dữ liệu sau P0 host sửa, 06/11/2026

Kết quả **GO cho phạm vi dữ liệu/API thuần G15a**. Dispatch BASE `f62f1574d9adcb402340fa91f56df94d523fdee1`. Lượt này dùng `/work/attach/G15a-in/d7` đã được host sửa; kiểm precondition bằng nội dung tệp, không dùng ancestry. `G15a.md` không có trong `/work/attach` hoặc repo; dùng task FU tường minh, COMMON/CONTRACT và danh sách acceptance đã lưu trong báo cáo G15a ở trên. Không tái dựng các yêu cầu thiếu bằng suy đoán.

### P0 và xuất dữ liệu

`P0_SUMMARY.json.repaired` khai báo đủ `obj.bench.k6.02` và `stop.k3.ho_tam_bac`. Hàng ghế đã ở (483.91,-852.11), yaw .22; halt đã ở (-748.71,220.59), điểm chờ (-749.28,217.79). Tất cả input manifest đạt. Mười input hình học hiện tại trùng byte các hash committed geometry trong P0 host. Không dời bất kỳ hàng nào trong hộp, không dùng cache làm bản đồ. Bằng chứng: `precondition.json`, `P0_SUMMARY.json`, `geometry_inputs.json` trong `/work/evidence/g15afu/`.

Chạy nguyên bộ sinh G15a đã merge hai lần, cả hai PASS / 0 vi phạm. Lần đầu publish đúng bảy output được phép; lần hai `changed:[]`; `--check` PASS / `changed:[]`. SHA-256 cả bảy tệp giữ nguyên qua hai lần sinh và check, cùng candidate preflight (`publication_audit.json`). Chỉ thay transit.routes[].stops, transit.positions, ferry.route/pos, objects.positions và events.positions/variants; thêm transit_geo.json/world_v2.json. Envelope, tên tuyến G0, fare, targetCount, stopTarget24 và ownerReview giữ BASE. Events có 32 positions theo affinity và 24 variants từ world_copy hiện có.

Có đúng 151 objects theo kind bench52 / tea_stall30 / vending20 / public_tap10 / ward_board8 / fuel4 / chess_table2 / court1 / bus_stop23 / ferry1. Transit có 23 stop duy nhất +2 pier, memberships9/8/7. Không thêm lại Việt Tiệp/via hoặc hàng giả. 55 fixedProps và toàn bộ footprint/movement/exclusion/spacing gates của generator đạt.

BENCHES_V2 thật đã commit: 16 gốc +44 stone +22 tea =82 site. 16 hàng gốc giữ byte/indices/seat offsets; STONE/TEA và frozen identities giữ nguyên. Ngoài block sinh chỉ có ba thay đổi đọc trong benchSeatWorld/nearestBench; cờ mặc định false, strict `on===true`. `tests/v2/content_tables.test.mjs` chỉ áp đúng năm thay đổi placeholder được bộ sinh hỗ trợ, không sửa assertion khác.

### Test output thật và lịch

Thêm `tests/v2/g15a_published.test.mjs` cùng fixture `tests/v2/fixtures/g15a_benches_base.json`. Test đọc các output đã commit, không dùng attachment, Git ancestry hoặc dependency bên ngoài. Fixture lưu 16 hàng BASE và 200 điểm/kết quả lấy trước publication; ghim SHA-256 block legacy. Test kiểm counts/ID/cross-table, hai tọa độ host đã sửa, strict flag và cả hai helper với 66 site mới, mọi halt và vị trí dwell trên graph hiện tại, cruise và dwell của mọi xe qua nhiều chu kỳ/wrap.

Trên BASE nguyên trạng trước publication: 1/5 guard đạt, 4/5 lỗi đúng tính năng thiếu (0 thay vì151 hàng; thiếu setBenchesV2; thiếu transit_geo). Sau publication:5/5 đạt cả với loader và lệnh Node thuần. Focused G15a hiện17/17,0 skip. Mã runtime/bộ sinh G15a không sửa.

Diagnostic độc lập đọc output thật kiểm 24 giờ game /24.412 mẫu bus (19.803 drive,4.609 dwell),17 canonical/9 tier thấp và85 departure boundary; không có lỗi. Raw gzip ở `transit_samples.json.gz`; proof ở `transit_diagnostics.json`.

| Đo từ output hiện tại | Kết quả |
|---|---:|
| Halt lệch drivePath lớn nhất |0,005602572 m|
| Halt nguồn gần node degree>=3 nhất |22,005129267 m|
| Vị trí dwell thực gần node degree>=3 nhất |22,005806487 m|
| Cruise tuyến01 /02 /03 |7,497899547 /6,905009949 /6,391216202 m/s|

Đò A giữ đủ5 điểm /227,959454 m,87s crossing /45s dock,38 lượt mỗi boat và neo đúng bến sau closing/day-wrap. Mọi stop/halt và toàn bộ cửa dwell được kiểm riêng theo route, ngoài lưới mẫu5s. Không nhận phép tính thuần là bằng chứng boarding online hoặc hiệu năng.

### Chạy lại acceptance

Mọi lệnh và exit code được ghi trong `/work/evidence/g15afu/*_command.json`; log cùng tên.

| Lệnh | Kết quả FU |
|---|---|
| `node /work/attach/G15a-in/checks.mjs inputs` |PASS manifest|
| `node /work/attach/G15a-in/checks.mjs requires /work/repo` |PASS17/17|
| `node tools/v2/gen_world_rows.mjs --input /work/attach/G15a-in/d7` hai lần |PASS,0 violations,7 output cùng byte|
| `node tools/v2/gen_world_rows.mjs --input /work/attach/G15a-in/d7 --check` |PASS sạch,không ghi|
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g15a_*.test.mjs` |17/17 PASS,0 skip|
| `node --test --test-concurrency=1 tests/v2/g15a_published.test.mjs` |5/5 PASS hermetic|
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/*.test.mjs` |BASE889=873pass/3fail/13skip; final894=878pass/3fail/13skip; không lỗi mới|
| `node /work/attach/G15a-in/checks.mjs provides /work/repo` |15/15 PASS|
| `node /work/attach/G15a-in/checks.mjs purity /work/repo` |PASS|
| `node tools/ci_brand_grep.mjs` |FAIL kế thừa; output trùng byte BASE,1 hit profile và encoded literals|
| `node /work/attach/G15a-in/checks.mjs brand /work/repo base` |PASS các dòng mới/tệp mới|
| `node tools/waterbfs.mjs` |5/5 PASS; đã xem ảnh debug|
| `git diff --check` |PASS|

Ba lỗi suite cuối giữ đúng tên và nội dung lỗi BASE: `G3c stage rectangles: portrait gauges, four bracket labels, predictor and controls never overlap` (portrait-controls corner-1); hai `migration 220: public/game, twice, prefix isolation, origins, constraints, cascade and RLS` vì danh sách bảng v2 đã mở rộng ở dispatch.13 skip cùng tên do thiếu packet/BASE riêng của G3a/G5a/b/c; không coi skip là pass. `test_comparison.json` lưu tên/kết quả BASE/final và đủ năm test mới đạt. `brand_comparison.json` chứng minh raw output scanner BASE/final cùng SHA-256. Một lần changed-brand/diff dùng tag base tạm vắng nên lỗi revision; đã khôi phục đúng dispatch và chạy lại PASS, giữ log lần lỗi; không thay mã để chiều checker.

### Tự kiểm, phạm vi và bàn giao

Tự kiểm: `/work/evidence/g15afu/self_review.md`; field/scope/byte audit trong `publication_audit.json` và `scope_audit.json`. KNOWLEDGE chỉ append mục `## G15aFU`; lịch sử G15a PARTIAL giữ nguyên. Không sửa dependency, package/lock, asset, migration, map/graph/terrain, bốn module world thuần, boot/network/phone hay các đường owner khác. Không push/deploy.

Không chạy game screenshot, diag hoặc tour riêng cho G15a vì chỉ thay pure/data theo phạm vi a; full-v2 vẫn chạy các browser fixture G3c/G9 có sẵn, không dùng chúng làm bằng chứng world/GPU. Ảnh duy nhất được xem riêng là water_debug.png. Không claim render, perf, live boarding hoặc runtime wiring. G15b/c/d có thể dùng dữ liệu đã qua gate; I1 tiếp tục nối boot/seating/transport/fuel/needs/pay theo hợp đồng. Chi tiết schema/default và lệnh tái sinh ở [G15_WORLD.md](v2/G15_WORLD.md).

STATUS: GO
