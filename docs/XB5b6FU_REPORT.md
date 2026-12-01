# XB5b6F — tái đo reservation sau XB5b6

Đã sửa lỗi provenance của inventory bằng phép đo mới world thật. XB5b9 hiện **7 pass / 1 fail**; XB5b6 giữ **20/20**. Không có overflow mới do XB5b6. Acceptance 8/8 chưa đạt vì thiếu đúng runner CPU32 đã được assertion ghim; không đổi source pin của metric lịch sử thành bằng chứng đo mới.

Snapshot xuất phát `b33396e` (root của hộp). Đã đọc primer trước mọi khảo sát; kiểm tiền điều kiện bằng nội dung: meshes SHA `689e68f76261f82243520cf817f7cc5140f8332c14c8561692117a313506a36d`, cull SHA `a33cf5b27e34dade474f28b50370e8a08a6f829fc62ba4783125a6808a04e388`, render có `export function buildStreetVisuals(`. Không dựa vào lịch sử nhánh XB5b6.

Chẩn đoán trước sửa, nguyên văn hai assertion:

1. `all real wire batches and collapsed kit geometry fit immutable submitted reservations`, `tests/gfx_xb5b9_contract.test.mjs:231`: `assert.equal(matched.length,1,'measured inventory must match the executing runtime')`; actual **0**, expected **1**, operator `strictEqual`. Test dừng ở provenance trước khi chạy kiểm submitted reservation. World/comparison vẫn ghim meshes `abca9fb76d8763df218f972637f35d56875dd9a02c59685b7c789978686e254b` và cull `9bca7bcf3b88808de505a2ca114a7f57fd0d9323f5fbddb896fd9048c9e6795c`.
2. `CPU fixed-state alias and coverage both pass at the same source camera`, dòng 308: `CPU evidence must match the executing runtime: js/gfx/street/meshes.js`; actual `689e68f76261f82243520cf817f7cc5140f8332c14c8561692117a313506a36d`, expected `abca9fb76d8763df218f972637f35d56875dd9a02c59685b7c789978686e254b`, operator `strictEqual`.

Bằng chứng gốc: `/work/evidence/xb5b6f/diagnosis.json`, `baseline/xb5b9-loader.tap` (6/2), `baseline/xb5b6.tap` (20/0). Lệnh trần `node --test tests/gfx_xb5b9_contract.test.mjs` trong hộp thiếu root package `three`, dừng trước test. Các lệnh có ý nghĩa dùng loader có sẵn theo tài liệu XB5b9: `node --import ./tests/net/register.mjs --test ...`; không cài gói hoặc sửa loader/test để né lỗi môi trường.

Quy trình đo inventory dựa trên `tools/qa/gfx/street_shots.mjs` nguyên SHA `e29e21f1dfd4609525905d78c0e938ca387db69959ca507cce893dd9e6e5041e`. Script evidence-local `capture_inventory.mjs` dùng cùng launch/init/pose/camera; HTTP overlay chỉ quan sát state sau khi PASSES chạy, không sửa runtime tracked. Lấy full-state thật trước trim và plan T3, lưu JSON gzip. Bản overlay bỏ CPU update benchmark và không chạy alias. Phân biệt rõ script capture này với runner CPU32 còn thiếu; `capture_provenance.json` ghi SHA và thay đổi.

Game-shot chuẩn chạy trước custom capture, đạt: vào game,0 pageerror/console error/JS–GLB request lỗi/asset lỗi, ảnh không trống. Đã xem `/work/evidence/shots/xb5b6f-start/01.png` và `inventory/c2_walk.png`. Capture inventory cũng valid, Chromium 156/SwiftShader, quality lite, viewport 640×360/DPR1, tier3. Không dùng timing/FPS/draw-call toàn game làm kết luận hiệu năng hoặc GPU. Mapping full→lite/N1 fallback của công cụ gốc giữ trong source; mọi request của capture thành công.

Camera phục hồi bằng source QA có SHA **khớp tuyệt đối** `ba96b3521da496b861c855985ae3331114896e03933dca7bee3725514e54ad1e`. Bỏ đúng các phần mở rộng XB5b6 của meshes còn lại nguyên file SHA `abca9fb76d8763df218f972637f35d56875dd9a02c59685b7c789978686e254b`, xác nhận mã factory cũ còn nguyên. Một thử phục hồi cull không khớp SHA; không dùng nó làm baseline hoặc chứng cứ tương đương mã cull. `source_recovery.json` giữ kết quả cả hai.

Đo mới Node sử dụng trực tiếp `trimWires`, `buildWireMeshes`, `buildKitMeshes`, `planCosts`, `itemLod`, `wireCellVisible`. Kiểm toàn bộ 5 profile, 95 batch/profile, counts và submission bounds Float32, actual collapsed geometry/costs, immutable caller plan và tất cả 20 camera cực trị trong fixture. Sau đó quét tám hướng tại mọi cột thật và tâm/bốn góc cell, source cameras, extrema cũ và golden/phone qua `resolveCamera`. Có **16.251 tên / 14.175 pose ngang khác nhau** mỗi profile; toàn bộ 70.875 rows riêng biệt được giữ gzip. Lượt lịch sử có 16.279 tên, 14.175 pose; không gắn nhãn số tên lịch sử là phép đo mới.

| Profile | Camera mới | Calls max / reservation | Submitted max / reservation | Góc vượt |
| --- | ---: | ---: | ---: | ---: |
| T3 | 14,175 | 13 / 28 | 259,344 / 480,000 | 0 |
| T2 | 14,175 | 13 / 24 | 215,300 / 320,000 | 0 |
| T2M | 14,175 | 11 / 13 | 118,976 / 144,000 | 0 |
| T1 | 14,175 | 11 / 10 | 59,080 / 80,000 | 3 |
| T0 | 14,175 | 6 / 6 | 42,068 / 32,000 | 461 |

T3/T2/T2M đạt strict reservations. T1/T0 là ngoại lệ kế thừa đã có trong assertion hiện hữu: 3/461 góc, max 59.080/42.068, không tăng. So từng hàng base/candidate của hai profile yếu bằng toàn bộ items đã khớp full hash và các base cell/cost/bounds được giữ, cùng cull hiện tại: mọi row bằng nhau, không có ID vượt mới. Các số này là chi phí submitted hình học, không phải GPU performance. Không nới SESSION_LIMITS hoặc sửa runtime.

Full pole/item hash của 3.071 records giữ `69b2acf7cd0cf2eca98eb3c43fbef2e859f76c818de6fa7f289f08d24d8083d7`; collider hash `4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945`. Cả 681 item poses trong compact fixture xuất hiện đúng trong full-state mới. Các canonical wire hashes không đổi:

| Profile | Wires | SHA256 |
| --- | ---: | --- |
| T3 | 31,987 | `5fbcfa2cf9970d1217b023a95ac0b8b73eee38442fa309a1cf4732f725130012` |
| T2 | 29,735 | `e66319c74f88112b575d34fab5ef2a162d5fec67a5af9a515ff7c3a15ce38cd0` |
| T2M | 23,601 | `89623b977e2e7eb0d0d6d26aae50fb01e7c44002faa84f73703c1e451c0f1e03` |
| T1 | 17,207 | `d65f6532ce311d14818e475bead95bf98c63384a1ffe3321083fec7806bb35f8` |
| T0 | 13,912 | `f2ba16584bafaa84f92717fbe1a99118a982b02e7530eb80437a1901dfd23037` |

Chỉ tái sinh `world.json.gz` và `budget_comparison.json`: sourceHashes hiện tại, renderAudit ghim measurement mới, và remeasuredSweep tách riêng khỏi sweep lịch sử. `fullInventorySha256`, historical base aggregates, compact inventory/costs/camera expectations và wire hashes giữ nguyên, ghi đúng là historical đã được kiểm lại. Pins của replay4 span, input và mass không phụ thuộc phần renderer được thêm; replay/mass kiểm lại khớp nên giữ nguyên bytes. `metric.json.gz` vẫn nguyên bytes vì chưa có phép đo CPU32 hợp lệ.

| Source hash hiện tại, không sửa runtime | SHA256 |
| --- | --- |
| `js/gfx/street/wires.js` | `e9aaadcac3def8ef2735de6a03ea44b7896d758c8d4818bfdfd87a6f0654c453` |
| `js/gfx/street/wire_material.js` | `85e023c8ebac142873a7932d55792ecf0cc6a94b9d98290783b4792fc5c4ebda` |
| `js/gfx/street/meshes.js` | `689e68f76261f82243520cf817f7cc5140f8332c14c8561692117a313506a36d` |
| `js/gfx/street/cull.js` | `a33cf5b27e34dade474f28b50370e8a08a6f829fc62ba4783125a6808a04e388` |
| `js/gfx/street/street_data.js` | `802cfb564b90b9576f1fb8957a7b824f8f45aad5df979ced6a9e5f43d692e693` |

| Fixture được tái sinh | SHA256 trước | SHA256 sau |
| --- | --- | --- |
| `world.json.gz` | `bf8044dd5ebfd4cf20c7f8239baf38ee53061e011e7b38136c2b4a9a0b996da7` | `6e9a3b2fbee8450e84634dc12396066cfa75cec08df1325b572f3c93031a153e` |
| `budget_comparison.json` | `a9153b23275adb6c1e1562532d99a1b915a15d9638cadadf49b0767043b62dc2` | `7b045cd1ff4b4167b58cff11d8c7f4e4b0e3c1ffaaa8a309bc77a8f55918d548` |

Render audit mới SHA `5e0ccac67bb012d3112b48462e41b7c733bb585a592d90c2a140015d487ff1f4`. Script/data/logs tái chạy nằm trong `/work/evidence/xb5b6f/`: `capture_inventory.mjs`, `audit_inventory.mjs`, `replay_reservations.mjs`, `verify_unchanged.mjs`, `regenerate_inventory.mjs`, `world_render_audit.json`, `recorded_camera_replay.json`, `fixture_regeneration.json`, `unchanged_streams_and_fixtures.json`, `inventory/full-state.json.gz`, `inventory/plan.json.gz`, `inventory/cameras_sweep.json.gz`, `inventory/budget_*.json.gz`. Tất cả raw lớn đã gzip; không chép asset/dependency vào patch.

CPU blocker: contract dòng312 bắt buộc `metric.runnerHashes.runner === ecbb068a4844d584544fb366d843df9f410d4cb2914b2bddef452c8d6ade87c8`. Tệp evidence-local `run_wire_metric.mjs` của XB5b9FUFU không có trong repo, `/work/attach`, `/work/evidence` hoặc hai archive attachment; danh mục archive ở `attachment_inventory.json`. Không có source baseline FU/legacy capture raw đi cùng runner. `tools/qa/gfx/wire_alias.mjs` đúng SHA lịch sử và camera đã khôi phục đủ, nhưng tạo runner khác sẽ không phải runner mà test bất biến yêu cầu. Đã hỏi đường dẫn evidence sẵn có trong lúc tiếp tục việc độc lập; chưa có đường dẫn bổ sung. Cần cung cấp runner đã ghim và các source/legacy inputs mà runner dùng để đo đủ32 mẫu tại5 pose cùng PC context. Không thay runner hash, ngưỡng, legacy denominator, assertions hoặc gọi metric lịch sử là số đo mới.

Named cuối: `node --import ./tests/net/register.mjs --test --test-reporter=tap tests/gfx_xb5b9_contract.test.mjs tests/gfx_xb5b6_contract.test.mjs` =27pass/1fail/0skip/0TODO, exit1 (`final_named.tap`). Tách theo tệp: XB5b9 **7/8**, reservation test đã xanh; XB5b6 **20/20**. Lỗi còn lại chính là CPU meshes source pin ở dòng 308. Hash test XB5b9 `b7f7ba2dde03fededba4963a4e51a70f013e75101ad7ac022f27a53fcc0d7868`, XB5b6 `935a4bd3e09a2f28af6786ad1826410c6af30d67a820f8e99eac19a361b2f180`; cả hai và mọi assertion wire nguyên byte.

Selector chạy `node /work/attach/primer/test_select.mjs --base b33396e --run`,43/1226 tệp, full=false, exit1: **`TEST_SELECT pass=278 fail=2 files=43 ms=424572 skip=14`**. Hai tệp fail: `tests/e10_hermetic_census.test.mjs` và `tests/gfx_xb5b9_contract.test.mjs`. E10 chạy lại trên1.045 module test nguyên bytes từ base, dùng metadata Git read-only:2pass/1fail, cùng11 chẩn đoán (`baseline/e10.tap`, `e10_comparison.json`); không phải hồi quy của bản sửa. XB5b9 fail còn lại là CPU pin đã nêu.14skip thuộc test chọn có input thiếu/optional, không phải skip được thêm; named contracts0skip/TODO. Không chạy full suite. Diag/brand inherited failures, decal XD3 và real-GPU thuộc phạm vi được loại trừ; không sửa hoặc nhận PASS các mục đó. Không spawn tác tử, install, push hay đổi file cấm.

Commit inventory/report/knowledge: `dc42155`; commit tài liệu kế tiếp ghi kết quả selector. Sau commit cuối chạy `node /work/attach/primer/accept_check.mjs --tag XB5b6F --base b33396e --spec /in/task.md --report docs/XB5b6FU_REPORT.md --out /work/evidence/xb5b6f/accept_check.json`. Với STATUS PARTIAL, checker chỉ kiểm hình thức báo cáo, không chứng nhận8/8; kết quả named/selector thực giữ ở trên. `git diff --check` đạt, chỉ4đường dẫn được phép thay đổi; không push.

STATUS: PARTIAL — reservation pin đã sửa bằng đo mới; XB5b9 7/8, thiếu runner CPU32 đã ghim để hoàn tất metric và acceptance 8/8.
