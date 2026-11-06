# G15a — báo cáo 06/11/2026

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
