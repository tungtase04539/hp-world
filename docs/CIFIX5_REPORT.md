# CIFIX5 — cổng XB5b9 còn đỏ trên noibo

Chưa sửa được hồi quy: tệp được chỉ định vẫn có 6 đạt / 2 hỏng / 0 skip. Hai assertion kiểm tra các kết quả nghiệm thu đã trượt trong bản bàn giao XB5b9 PARTIAL; thêm một pin provenance không còn khớp sau khi gộp. Giữ nguyên runtime, test, fixture và các ngưỡng nghiệm thu. Lượt này bổ sung báo cáo và kiến thức có bằng chứng, không nhận kết quả GO.

Base hiện tại: `c09bf8fcde51d6e660e3503c8f3b3f031b69c769`; cây ban đầu sạch. Đã đọc primer trước, sau đó CLAUDE.md, các mục KNOWLEDGE liên quan, đặc tả gốc, failures.txt và culprit.diff. Không tìm merge bằng lịch sử noibo hoặc dựng lại tổ tiên. Bằng chứng của lượt này ở `/work/evidence/CIFIX5/`.

## Nguyên nhân gốc

Merge XB5b9 thêm `tests/gfx_xb5b9_contract.test.mjs` cùng các fixture đo thực, trong khi chính `docs/XB5b9_REPORT.md:105` đã ghi kết quả cuối **6 pass / 2 fail**, và `docs/XB5b9_REPORT.md:119` chốt PARTIAL. Đây là các cổng nghiệm thu chưa hoàn tất được đưa vào CI, không phải lỗi chập chờn hay thiếu gói để chạy test. Lần chạy bằng đúng lệnh CI tái hiện cả hai tên lỗi.

1. **Provenance kiểm kê bị cũ, che lỗi budget phía sau.** `tests/gfx_xb5b9_contract.test.mjs:173` chọn arm bằng SHA-256 toàn bộ năm tệp nguồn. Candidate khớp bốn tệp, riêng `js/gfx/street/street_data.js` khác: fixture ghim `71939ee3652a5a924e43106f1021d7aef5812b70ef878f4f4704d7ebc474d132`, hiện tại là `802cfb564b90b9576f1fb8957a7b824f8f45aad5df979ced6a9e5f43d692e693`. Vì vậy dòng 174 nhận 0 arm thay vì 1.

   Bằng chứng byte: **66.289 byte đầu**, đúng ba dòng header/STREET_KIT/STREET_RULES của tệp hiện tại, có SHA-256 trùng tuyệt đối pin cũ. Phần thêm 20.741 byte là export `STREET_SIGN_SYSTEM` tại `js/gfx/street/street_data.js:4`, đã được ghi nhận trong KNOWLEDGE mục XB5b1. Không có bằng chứng rules/kit bị thay đổi. Xóa export này hay sửa tay tệp sinh tự động để quay lại hash cũ sẽ phá công việc đã gộp, không sửa nguyên nhân nghiệm thu.

   Sau provenance còn có lỗi thật: replay độc lập các hàng worst bằng `itemLod`, `wireCellVisible`, `planCosts` đang chạy khớp toàn bộ số đếm đã ghi, gồm active/submitted/shadow. Cả hai arm đều có 20 hàng được replay (40 hàng tổng cộng); đây là tính lại số đếm từ fixture, không phải quét mới hàng chục nghìn góc hay đo GPU. Kết quả candidate: T1 có 11 calls so với trần 10; T0 có 42.788 submitted triangles so với trần 32.000. Hai góc T0 trong fixture lần lượt là 42.788 và 42.216, so với arm base 42.068 và 41.496. Chỉ sửa pin sẽ vẫn trượt assertion tại dòng 217.

2. **Fixture CPU chứa số đo trượt, và test chỉ tính lại tỷ lệ từ các số cố định.** `tests/gfx_xb5b9_contract.test.mjs:221` đọc `metric.json.gz`; dòng 226 yêu cầu source hash phải bằng một trong hai arm; dòng 236 tính tỷ lệ từ fixture rồi dòng 240 yêu cầu danh sách lỗi rỗng. Các hash candidate khớp runtime hiện tại, camera hashes khớp legacy, mẫu số khác 0, mỗi mẫu đủ 32 frames / 10 giây danh nghĩa / 640×360 / post=false. Cả hai arm có sẵn đều trượt năm điều kiện dưới đây.

| Profile / pose | Alias base → candidate | Coverage base → candidate | Điều kiện candidate còn trượt |
|---|---:|---:|---|
| T3 c2_walk | 1,223197 → 1,109540 | 1,209885 → 1,265819 | alias ≤ 0,5 |
| T3 tangle_1 | 0,405962 → 0,323480 | 0,885485 → 0,923264 | coverage ≥ 1 |
| T3 tangle_2 | 1,359953 → 1,023356 | 1,117341 → 1,218084 | alias ≤ 0,5 |
| T3 tangle_3 | 1,099425 → 0,704667 | 1,131435 → 1,185109 | alias ≤ 0,5 |
| T1 c2_walk | 0,891177 → 0,796597 | 1,244698 → 1,300648 | alias ≤ 0,5 |

Các tỷ lệ trên được tính lại từ tử số/mẫu số có sẵn, không gọi là số đo browser mới. `/work/evidence/CIFIX5/diagnosis.json` giữ số chính xác, provenance và từng lỗi; `diagnose.mjs` là runner độc lập tái lập phép tính. Exit 0 của runner chỉ xác nhận phép tính/assertion đối chiếu, không xác nhận các cổng XB5b9 đạt.

## Đối chiếu đặc tả và quyết định về test

`/work/attach/CIFIX5-in/orig_spec.md`, mục 2: “SESSION_LIMITS main calls28/24/13/10/6 and triangles480k/320k/144k/80k/32k for T3/T2/T2M/T1/T0 are immutable.” Mục 3: “alias ratio new/legacy <=0.5 AND wire-pixel coverage new/legacy >=1.0 at the SAME pose”, đồng thời “If data assertions pass but metric fails, report PARTIAL.”

Do đó không có thay đổi được duyệt từ ngưỡng cũ sang ngưỡng mới để biện minh đổi kỳ vọng thành các lỗi đã biết hoặc nhận các tỷ lệ hiện tại là đạt. **Không đổi test nào, không đổi fixture nào.** Pin toàn bộ street_data là lỗi tích hợp có chứng minh, nhưng sửa riêng nó không giải quyết budget/CPU. Tính đúng của các yêu cầu budget/alias/coverage vẫn được giữ nguyên.

Runtime XB5b9 trong culprit.diff giữ stream cũ rồi thêm strand tại `js/gfx/street/wires.js:107` và cross-span tại dòng 124; material tăng width/fringe tại `js/gfx/street/wire_material.js:31`, dòng 34 và dòng 55; mesh thêm aEdge tại `js/gfx/street/meshes.js:37`. Các thay đổi đã khôi phục khối dây nhưng chưa đạt trần submitted work và cổng alias/coverage theo báo cáo gốc. Không đủ bằng chứng để chọn một thay đổi shader/geometry cụ thể rồi tuyên bố hai cổng đạt.

Với các fixture hiện tại, một thay đổi runtime không thể tự làm test CPU xanh: giữ hash khớp một trong hai arm thì vẫn đọc các tỷ lệ đỏ cố định; đổi source thì trượt provenance trước khi đọc tỷ lệ. Bản sửa đúng cần cải thiện runtime và **tái đo**, thay fixture bằng bằng chứng đạt thực sự cùng camera/protocol, đồng thời cập nhật provenance đúng nguồn sinh. Không thể sửa bằng cách điền số đạt vào fixture.

Các đầu vào tái đo của lần XB5b9 không có trong hộp CIFIX5: `/work/attach/XB5b9-in/` (COMMON/XD3/FACTS/CONTRACTS và pins hook legacy), `/work/evidence/xb5b9/run_wire_metric.mjs`, `/work/evidence/xb5b9/wires/cameras.json`, `/work/evidence/xb5b9/wires/summary.json`. Fixture metric chỉ lưu camera hashes, không có các ma trận hoặc runner nguyên bản để chứng minh protocol/pin cũ. `assets_lite/` có mặt; không quy lỗi cho thiếu asset hoặc thiếu npm. Không dựng giả đầu vào bị thiếu. Chi tiết sự hiện diện tệp nằm ở `provenance_and_inputs.json`.

Công việc tiếp theo cần bộ bằng chứng/input XB5b9 gốc: giảm submitted work và call count của renderer, giữ stream/khối dây; chỉnh material đạt cả hai điều kiện ở năm pose; chạy lại phép đo nguyên bản rồi tạo fixture có provenance đúng. Chưa có bản vá runtime đã xác nhận trong lượt CIFIX5 này.

## Thay đổi và kiểm tra

Chỉ thêm `docs/CIFIX5_REPORT.md:1` và cập nhật KNOWLEDGE mục 10/mục CIFIX5. Mã chẩn đoán và số liệu nằm ngoài repo ở thư mục evidence. Không thay runtime, test, asset, ASSETS_SHA, công cụ tools/ai hay cấu hình cấm; không cài gói, push hoặc deploy.

Lệnh CI chạy từ gốc repo, giữ nguyên:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb5b9_contract.test.mjs
```

| Lượt | Đạt | Hỏng | Skip | Exit | Log |
|---|---:|---:|---:|---:|---|
| Trước, base c09bf8f | 6 | 2 | 0 | 1 | `/work/evidence/CIFIX5/before.tap` |
| Sau, kiểm cuối cùng đúng lệnh CI | 6 | 2 | 0 | 1 | `/work/evidence/CIFIX5/after.tap` |

Lệnh chẩn đoán: `node --import ./tests/net/register.mjs /work/evidence/CIFIX5/diagnose.mjs`, exit 0; giữ hai lỗi nghiệm thu, replay 40 hàng worst và tính lại 10 hàng metric của hai arm. `fixture_audit.json` ghi hash của từng nguồn; `diagnose.log` ghi các lỗi phát hiện. Không sửa hoặc nạp thay test/fixture trong phép chẩn đoán.

Preflight `node /work/attach/primer/test_select.mjs --files tests/gfx_xb5b9_contract.test.mjs --json` trả `full=false`, chọn 15 tệp gồm 14 test scanner/release/AI ngoài tệp được giao. Không chạy `--run` trên tập này vì CIFIX5 giới hạn chỉ test hỏng và khu vực runtime đã sửa; runtime không đổi. Đã chạy lại riêng đúng lệnh CI, cùng hai lỗi tại dòng 174/240, 0 skip/TODO/cancelled. Không có dòng `TEST_SELECT pass=…` của lượt CIFIX5 và không lấy dòng lịch sử XB5b9 làm kết quả hiện tại. Quyết định phạm vi được lưu trong `test_scope.json`.

`git diff --check` đạt. `unchanged_runtime_tests.json` đối chiếu 22 tệp street runtime/test/fixture với HEAD ban đầu, không có khác biệt. Bước bàn giao sau commit: `node /work/attach/primer/accept_check.mjs --tag CIFIX5 --report docs/CIFIX5_REPORT.md --out /work/evidence/CIFIX5/accept_check.json`; log lưu ở `accept_check.log`. Checker với STATUS NO-GO kiểm định dạng bàn giao, không xác nhận test hoặc nghiệm thu đồ họa đã xanh. Không chạy browser/diag/tour vì không thay mã world và không có phép đo mới để nghiệm thu.

STATUS: NO-GO: budget T1/T0 và cả năm cổng CPU còn trượt; fixture ghim kết quả đỏ, thiếu bộ đo/camera/provenance gốc để tái đo hợp lệ.
