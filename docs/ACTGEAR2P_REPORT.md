# ACTGEAR2P

Base ghim: `98acba70a935cc9498f2e8e8b53e3187e7ce86e4`. Nhánh `mac/ACTGEAR2P`. E: `/Users/macstudio/hp-world-work/jobs-out/ACTGEAR2P`.

## Phạm vi cần sửa trước khi hoàn tất

Spec ghi “Scope: only js/activities/fishing_gear.js, ... js/activities/route_beacon.js” và precondition yêu cầu file beacon ấy tồn tại. Cả hai đường đều không tồn tại ở base ghim. Thân cần thực tế nằm trong `js/hobby/fish_mesh.js`; beacon nằm trong `js/map2/route_beacon.js`. Đã hỏi sửa hai đường qua câu hỏi async; chưa có câu trả lời. Không tự coi việc chờ là chấp thuận. Hai file thực tế giữ nguyên byte.

## Đã làm trong phạm vi

`js/hobby/rod_looks.js` thêm hai băng bạc #DCE7EC rộng 5 px ở tay cầm sợi đen, phân biệt với bần mun ấm. Không đổi default painter, hình học/fittings, API, danh mục GEAR, tabs, Board host hoặc hold split. `tests/actgear2p_polish.test.mjs` kiểm băng bạc đủ rộng và giữ màu bần mun. KNOWLEDGE chỉ thêm một dòng trong khối ACTGEAR2.

## Bản sửa đầy đủ đã chuẩn bị trong E

`E/candidate/` và `E/APPLY_AFTER_SCOPE_CORRECTION.patch` chứa: tip/butt 1,2/2,5 cm trên thân 3,6 m; vòng vàng bám sát bán kính mới; alpha beacon `mix(0.35,1.0,pow(vBeaconFacing,3.0))` và cache key mới; hai oracle hình học/shader cập nhật tối thiểu; regression đủ bốn ca. Bản này chưa cài vào nhánh. Regression preview đỏ 4/4 trên BASE và xanh 4/4 với source chuẩn bị; toàn `tests/actgear2*.test.mjs` preview xanh 27/27. Không dùng kết quả preview làm kết quả của code đang commit.

## GPU và diag

Tự chụp 36 PNG ở `E/owner/base/`, `E/owner/after/` (nhánh đang commit) và `E/owner/prepared/`: mỗi bộ gồm năm cần tại PC 1280×720 T3, năm cần tại phone 390×844 CSS T1, beacon 21:00 góc ngang và nhìn xuống 77,35°. Mọi boot ghi GPU `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`, qua openGame/gpulock, cổng 0, asset Git cục bộ, 0 lỗi JS/HTTP và 0 request ngoài. Từng ảnh có hash/camera trong capture.json; `E/owner/verification.json` kiểm hash/kích thước PNG và camera/viewport trùng cả ba bộ. Camera cần 6 m, pitch 0,12, FOV 60°, scale mesh nguyên 1. Các ảnh `prepared` phục vụ source chuẩn bị qua HTTP route; không phải ảnh của nhánh hiện tại.

Tên ảnh bắt đầu `nam_can_cung_camera_T3`, `nam_can_cung_camera_dt_T1`, `so_sanh_beacon_dem_T3` đúng Task 3. Đã xem ảnh thật và các bảng so sánh crop 1:1: nhánh hiện tại vẫn còn thân cần mảnh, băng tay cầm riêng chưa đóng Task 1; beacon chưa sửa. Preview dày hơn, năm finish phân biệt được, cột vàng còn thấy trên nhãn đích ở góc 77,35°. Bảng so sánh được ghép CPU từ PNG Metal, không dùng để claim GPU/perf.

Base và HEAD cùng có export `soloLifeWalletRef` trùng tại `js/life_solo.js:5/7`, làm game không boot. `E/boot-probe.json` ghi SyntaxError; file sản phẩm này không sửa. Harness ảnh/diag chỉ bỏ dòng trùng y hệt trong HTTP response, cả trước và sau, ghi hash nguồn và fixture trong capture.json/diag-fixture.json. Đây là giới hạn bằng chứng, không phải sửa sản phẩm. Chọn cần dùng DOM click vào control hiện có vì nút Đồ ở BASE thừa kế pointer-events:none; không dùng các ảnh để chứng nhận thao tác pointer/touch.

`tools/diag.mjs` chạy thật qua `E/run_diag.mjs` với cùng normalization QA: exit 0, T3/Metal, tất cả thực thể OK, 0 lỗi JS; giao thông wrongSide/offRoad/wrongWay/overlap/outside đều 0. Không có claim FPS/perf trên shared host.

## Kiểm thử nhánh đang commit

`tests/actgear2*.test.mjs`: 24/24 pass plain và 24/24 pass preloaded, không fail/skip/todo (`E/owned-plain.log`, `E/owned-preload.log`). Regression grip đỏ đúng assertion trên BASE ở cả hai mode (`E/owned-base-red*.log`), xanh trên nhánh; lượt chốt regression đạt 1/1 ở cả hai mode (`E/final-new-plain.log`, `E/final-new-preload.log`). Gate preview 27/27 và full-regression BASE đỏ 4/4 là kết quả riêng của patch chuẩn bị. `E/scope-check.json` xác nhận ngoài khối ACTGEAR2 trong KNOWLEDGE và các file bảo vệ nguyên byte. `git diff --check` và `git apply --check E/APPLY_AFTER_SCOPE_CORRECTION.patch` đều đạt.

## Selector và lỗi base/env

Chạy selector một lần với `--base 98acba70a935cc9498f2e8e8b53e3187e7ce86e4 --run`, deadline 5400 s; không chạy full suite. Lệnh bọc ở `E/deadline.mjs`; `E/force_test_exit.mjs` chỉ thêm `--test-force-exit` cho các Node test runner để handle Linux cũ không giữ tiến trình sống sau khi hết assertion. Các test browser hiện có được chạy headless theo selection, không loại vì giới hạn Node của regression mới. Entrypoints ghi ở `E/selected-browser-entrypoints.json`.

```text
TEST_SELECT_INFO base=98acba70a935cc9498f2e8e8b53e3187e7ce86e4 changed=4 selected=471/1954 full=no graph_ms=704 parsed=5552 reparsed=0
TEST_SELECT pass=4333 fail=101 files=470 ms=3254859 skip=20
```

Selector hoàn tất sau 54 phút 15 giây, exit 1, không timeout; log và deadline receipt ở `E/test-select.log`, `E/test-select.exit.json`. `fail=101` là kết quả gốc: 5 lỗi wrapper đã được sửa và chạy lại xanh; 96 sự kiện còn lại (gồm 2 callback cancel) khớp base/env. `TEST_SELECT_DARWIN_SKIP tests/fix2fu_watchdog.test.mjs` là base/env: watchdog đòi `/proc`, CI Linux chạy lại, nên 471 file chọn còn 470 file chạy. Chờ slot không được dùng làm lý do NO-GO.

Shared `core.worktree` trỏ sang cây job khác dù dùng `git -C`; mọi lệnh Git của job này ghim `--work-tree=<worktree ACTGEAR2P>` theo từng lệnh, không sửa config chung. Wrapper `E/git-shim.mjs` ban đầu áp dụng nhầm override cho fixture `git init`, gây 5 lỗi assertion trong ba tệp. Đã sửa wrapper chỉ trong E và chạy lại đúng ba tệp: `gfx_gbdc_decal_gen` + `gfx_ktx2` đạt 29/29; `v2/cifix61_sevb_scope` đạt 3/3. Log gốc giữ nguyên, log sửa ở `E/fixture-rerun.log`, `E/fixture-v2-rerun.log`.

Mọi lỗi còn lại đã chạy đối chứng bằng source archive đúng base ghim, metadata Git riêng và dependency có sẵn; không thay assertion, không sửa sản phẩm. Tên và vị trí lỗi trùng base ở cả năm nhóm (`E/selector-analysis.json`):

| Nhóm | Lỗi kế thừa | Bằng chứng base |
| --- | --- | --- |
| Root | E10 thiếu khai báo Git input của hai test ACTGEAR2 cũ; NX86 cần Linux `prctl` | `base-root-failures.log` |
| V2 | Graph/solo import vấp export trùng; I1e/NX07/NX75 cần `/proc`/supervisor Linux và assertion nền | `base-v2-failures.log` |
| Pages | Export trùng làm parser/build/census hỏng; manifest hash cũ; hai callback bị cancel giống base | `base-pages-failures.log`, `base-pages-extra.log` |
| QA khác | NX182 GDD trace vấp cùng export trùng | `base-other-failures.log` |
| Server | I1a đòi `/work`; I1e đọc `/proc`; NX140 hai replay control và ngưỡng RSS con lỗi giống base | `base-server-failures.log`, `base-server-nx140.log` |

Đây là base/env, không phải lý do NO-GO của deliverable. NO-GO bên dưới chỉ vì hai thay đổi bắt buộc chưa được áp dụng trong WRITE_SET được cấp.

## Test oracles updated

Không sửa oracle hiện có trên nhánh đang commit. Hai oracle cập nhật trong patch chuẩn bị, theo Task 1/2, chỉ được áp dụng sau khi sửa phạm vi: bán kính `.0025/.011` → `.012/.025` trong `tests/actgear2_rods.test.mjs`; giữ topology/UV/normal/chiều cao fittings, cho vòng vàng đổi bán kính và yêu cầu alpha floor trong `tests/actgear2fu_contrast.test.mjs`.

## Incidental

Không có. Không push/deploy/release, tải mạng, cài dependency hoặc gọi child agent. Một capture bị treo đã được dừng sau khi xác minh PID là hậu duệ shell phiên này và cwd đúng worktree; bằng chứng `E/owned-gpu-retry-stop.json`.

STATUS: NO-GO: cần sửa WRITE_SET sang js/hobby/fish_mesh.js và js/map2/route_beacon.js để áp dụng thay đổi bán kính và beacon
