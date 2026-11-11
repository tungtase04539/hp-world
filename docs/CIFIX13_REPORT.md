# CIFIX13 — hồi quy đo HUD cẩu khi host chưa có CSS

Base noibo trong hộp: `3ea950ba7c1c5ad209410b88cfef4f898ef3dd92`, cây sạch khi bắt đầu, ngày 2026-11-10 UTC. Cả ba tệp được báo đều tái hiện đỏ bằng đúng lệnh CI trước khi sửa; không có tệp nào đã xanh trên base này. Dùng `culprit.diff` và đặc tả NX09 đính kèm, không tìm/dựng lịch sử noibo.

## Nguyên nhân gốc và sửa mã

Hunk NX09 tại `js/jobs4/port/crane.js:217` đổi nguồn đo từ stage sang overlay để thống nhất CSS pixels, origin và scale của HUD thật. Tuy nhiên, nhánh dự phòng khi không có `getComputedStyle` cũng lấy rect overlay. Host hợp đồng NX21 không có CSS engine: stage có rect riêng, còn overlay nhận rect mặc định bằng viewport. Các nhãn vẫn được host đặt tương đối với stage. Vì vậy phép đặt nhãn dùng một origin/kích thước khác phép hiển thị.

Số đo từ production `mountCrane`, seed17/rank `hoc_viec`, cập nhật300ms; các tọa độ đều là viewport pixels:

| Host | Stage `(left,top,width,height)` | Overlay chưa resolve | Predictor đáy trước → sau | Đáy stage |
| --- | --- | --- | --- | --- |
| 390×844 | `(12,70,366,564)` | `(0,0,390,844)` | 704 → 626 | 634 |
| 844×390 | `(12,70,820,110)` | `(0,0,844,390)` | 240,98855 → 172 | 180 |
| 1280×720 | `(12,70,1256,440)` | `(0,0,1280,720)` | 580 → 502 | 510 |

Ở portrait, NX09 chọn predictor top610 trong tọa độ overlay sai; host hiển thị tại stage.top70 +610 =680, đáy704 >634. Sau sửa, area dùng stage cao564, top cục bộ532; top thật602, đáy626, còn8px mép stage. Bốn bracket cũng trở lại cùng hệ tọa độ.

Sửa duy nhất mã chạy tại `js/jobs4/port/crane.js:217`–`:220`: chỉ dùng rect/tỉ lệ overlay khi cả width và height CSS đã resolve thành số hữu hạn. Khi chưa có kích thước CSS, dùng rect stage và scale1. Giữ nguyên nhánh overlay có CSS, resize/load/camera invalidation, phép đo nhãn/blocker và bố trí NX09. `KNOWLEDGE.md:2353` ghi bẫy host chưa có CSS và cách xử lý.

Giữ ý định đặc tả NX09 §2: “use a single coordinate space and actual rendered sizes/bounds”; §3: “Do not alter physics/scoring/simulation, replay events, recorder”. Chỉ thay nhánh đo dự phòng; CSS, camera pose, vật lý, chấm điểm, replay, asset/ASSETS_SHA và tools/ai không đổi.

## Test trước/sau

Mỗi lệnh sau chạy riêng từ gốc repo, đúng lệnh CI, không biến môi trường bổ sung:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g3a_isolation.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g3c_isolation.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx21_port_isolation.test.mjs
```

| Tệp CI | Trước: đạt/hỏng/skip | Sau: đạt/hỏng/skip | Exit trước → sau |
| --- | --- | --- | --- |
| g3a_isolation | 1/1/0 | 2/0/0 | 1 → 0 |
| g3c_isolation | 1/1/0 | 2/0/0 | 1 → 0 |
| nx21_port_isolation | 35/12/0 | 47/0/0 | 1 → 0 |
| Tổng | 37/14/0 | 51/0/0 | |

Lỗi gốc là `NX21_CRANE_LAYOUT: 390x844 host rectangles predictor clipped outside stage`. NX21 còn đỏ dây chuyền ở positive controls, source export và proof matrix; sửa cùng nguồn đo làm các trường hợp này xanh, đồng thời giữ các mutation âm qua cả G3a/G3c. Tất cả cancelled/todo bằng0. Historical audit không được yêu cầu nên chỉ in diagnostic opt-in như cũ; các current invariants vẫn chạy, không có skip.

Các test liên quan trực tiếp cũng được đối chiếu:

| Khu vực | Trước: đạt/hỏng/skip | Sau: đạt/hỏng/skip |
| --- | --- | --- |
| g3c_mount + g3c_crane + g3c_props | 20/0/0 | 20/0/0 |
| g3f_mount + g3h_ui, các consumer của mountCrane | 15/0/0 | 15/0/0 |
| g3c_layout, stage Chromium thật | 1/0/0 | 1/0/0 |
| nx09_crane_portrait, gồm mutation âm | 3/0/0 | 3/0/0 |
| Tổng 10 tệp ảnh hưởng, tính cả ba tệp CI | 76/14/0 | 90/0/0 |

Lệnh nhóm Node:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g3c_mount.test.mjs tests/v2/g3c_crane.test.mjs tests/v2/g3c_props.test.mjs
node --import ./tests/net/register.mjs --import /work/evidence/cifix13/base-register.mjs --test --test-concurrency=1 tests/v2/g3f_mount.test.mjs tests/v2/g3h_ui.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g3c_mount.test.mjs tests/v2/g3c_crane.test.mjs tests/v2/g3c_props.test.mjs tests/v2/g3f_mount.test.mjs tests/v2/g3h_ui.test.mjs
```

Lệnh thứ hai là baseline replay: loader ngoài repo chỉ thay `crane.js` bằng byte dispatch đã lưu bởi `git show HEAD:js/jobs4/port/crane.js`; các tệp còn lại nguyên byte. Không phục hồi base đè cây đang sửa.

Browser dùng một Chromium owner, service workers bị chặn, origin base phục vụ đúng crane.js dispatch, origin candidate phục vụ bản sửa. Đã đọc API `/opt/box/game-shot.mjs`; công cụ đó chờ `__hp` của cả thế giới nên sân crane độc lập dùng owner Playwright tại `/work/evidence/cifix13/browser-owner.mjs`. Không chạy thế giới/GPU/performance ngoài phạm vi.

Lệnh browser trước/sau, với `phase=before|after`, `session=base-session|session`; sau có đối chiếu replay thêm `NX09_PARITY_BASE=/work/evidence/cifix13/nx09/before/replays.json`:

```sh
G3C_SESSION=/work/evidence/cifix13/<session>.json G3C_LAYOUT_OUT=/work/evidence/cifix13/<phase>-browser-layout.json node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g3c_layout.test.mjs
G3C_SESSION=/work/evidence/cifix13/<session>.json NX09_OUT=/work/evidence/cifix13/nx09 NX09_RUN=<phase> NX09_NO_SHOTS=1 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx09_crane_portrait.test.mjs
```

G3c có37 mẫu; NX09 có68 mẫu mỗi phía: portrait390×844, landscape844×390, PC1280×720, ngày/đêm, touchdown/mid-lift, predictor bật/tắt, camera ngoài/cab thật, resize lặp khi clock đứng, project provider/Three fallback, host translate/scale1,125, teardown. Checker0,5px không đổi; mutation khôi phục bố trí lỗi vẫn bị từ chối tại `portrait-controls corner-1 clipped outside stage`. Các replay `perfect/average/sloppy/night` có cùng events/state/score, hai JSON SHA256 đều `f4f5552d90e5158ac1d4ddc9ef7d915e65696dd0a0c8c40ec7b07013833492e2`. Không lỗi JS/request trong mẫu browser. Đã xem hai crop portrait/landscape: bracket1–4, offset và predictor đều trong stage.

## Phạm vi kiểm chọn và bằng chứng

Đã xem plan `node /work/attach/primer/test_select.mjs --base 3ea950ba7c1c5ad209410b88cfef4f898ef3dd92 --json`: full=false, tự chọn153/1269 tệp do graph bảo thủ. Theo CIFIX13 mục4 chỉ chạy ba tệp CI và khu vực sửa, lọc còn9 tệp cẩu/cảng rồi thêm g3c_props: tổng10. Dùng nguyên `runTests` của selector cho danh sách đã lưu trong `affected-tests.json`, concurrency1; bridge NX09 cho browser dùng lại cùng owner. Lệnh đầy đủ và biến môi trường ở `commands.txt`, executor ở `run-affected.mjs` trong bằng chứng. Không chạy cả bộ hoặc toàn plan153 tệp. Acceptance dùng `--no-tests` để không tự chạy lại plan rộng; các test yêu cầu đã chạy độc lập và trong nhóm giới hạn này.

Kết quả vòng cuối: `TEST_SELECT pass=90 fail=0 files=10 ms=270169`; skip0, cancelled0, todo0, exit0. Đây là nhóm giới hạn theo yêu cầu CIFIX13, không phải kết quả của toàn plan153 tệp. Log `selected-tests.log` và matrix `nx21-matrix.json` giữ đầy đủ các trường hợp âm/dương.

Kiểm nghiệm thu sau commit: `node /work/attach/primer/accept_check.mjs --tag CIFIX13 --spec /in/task.md --report docs/CIFIX13_REPORT.md --no-tests --out /work/evidence/cifix13/acceptance.json` đạt `ACCEPT_SUMMARY ok=1 status=GO fails=-`, không thay đổi chưa commit. Cảnh báo duy nhất `tests_skipped` là việc chủ động không gọi lại selector rộng trong bước kiểm cấu trúc; 90 test ảnh hưởng ở trên đã thực thi, không skip test nào.

Không thêm/sửa bất kỳ test, helper, checker, ngưỡng hay kỳ vọng nào. Các test hiện có đủ bắt hồi quy; không cần ngoại lệ đổi test. Diff chỉ gồm `js/jobs4/port/crane.js`, `KNOWLEDGE.md`, báo cáo này. Không cài phụ thuộc, push hoặc deploy.

Bằng chứng thô tại `/work/evidence/cifix13/`: `before-*.log`, `after-*.log`, `test-counts.json`, hai tệp `*-host-rects.json`, `nx09/{before,after}/rects.json`, `replays.json`, `negative.json`, `validation-summary.json`, `browser-lifecycle.json`, crop `after-{portrait,landscape}-stage.png`, hashes, plan/scope selector và `selected-tests.log`. JSON lớn được gzip sau kiểm; SwiftShader chỉ chứng minh layout/chức năng, không có kết luận hiệu năng GPU.

STATUS: GO
