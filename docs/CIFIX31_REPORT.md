# CIFIX31 — hồi quy test lifecycle NX91 trên noibo

Ngày kiểm: 2026-11-12. Base hiện tại: `9a5443064d6c75d47db4c8accfbc937894befb87`, working tree ban đầu sạch. Candidate mã/test: `c290a45`; báo cáo này bổ sung kết quả kiểm cuối. Đọc primer đầu tiên, dùng `culprit.diff` được cấp để phân tích; không tìm lại lịch sử noibo. Bằng chứng được ghi liên tục trong `/work/evidence/cifix31/`.

Lệnh CI chính xác, chạy từ gốc repo: `cd server && node --test --test-concurrency=1 test/nx91_lifecycle.test.js`. Trước sửa: exit 1, **1 đạt / 1 hỏng / 0 skip** trên tổng 2 test. Test tắt V2 đã xanh trên base và giữ nguyên. Test bật V2 hỏng ở phép so sánh inventory, sau khi boot và readiness đã thành công. Log: `lifecycle-before.tap`.

Nguyên nhân gốc là kỳ vọng sai trong **test mới** do NXWa thêm, không phải lỗi trả tiền hoặc đăng ký provider. `/work/attach/CIFIX31-in/culprit.diff:933` thêm toàn bộ `nx91_lifecycle.test.js`; assertion tại dòng 36 cũ ghim đúng ba provider `eat`, `fleet_rental`, `ride` dù fixture dùng `FEATURES` thật và thư mục discovery mặc định. Hai tệp production trong diff NXWa chỉ bổ sung proof/settlement cho đơn eat chưa trả lương; không thay hợp đồng loader hoặc loại bỏ các feature dịch vụ khác.

CI đính kèm ghi nhận năm provider, có thêm `photo/tour`. Trên base hiện tại có sáu provider, thêm cả `repair`. Sai khác này được tái hiện bằng lệnh CI, không suy ra từ tổ tiên Git.

Áp dụng ngoại lệ **test sai** tại mục 3 của yêu cầu CIFIX31, với căn cứ cụ thể cho test bật V2:

- Đặc tả NXWa, `/work/attach/CIFIX31-in/orig_spec.md:57`: **“Test V2 enabled via normal directory discovery and V2 disabled with zero new providers/routes/timers/DB calls”**. Phần A3 chỉ yêu cầu **“Add the opt-in branch only in the eat section of integration/providers.js and its shop4 import”**; không yêu cầu giới hạn discovery còn ba loại.
- `docs/v2/CONTRACTS.md:486` yêu cầu registry bật V2 **“then awaits feature loading”**; dòng 498–499 quy định **“Only regular files matching V2_FEATURE_FILE load”**. Loader thực tế ở `server/src/game/v2/registry.js:32` nạp toàn bộ tệp hợp lệ từ thư mục mặc định, không có whitelist ba provider.
- NX94 chủ đích đăng ký `photo`: `docs/NX94_REPORT.md:11` ghi **“G0c tìm svc_photo; adapter dùng registerServiceProvider”**; `server/src/game/v2/features/svc_photo.js:7` xuất `SERVICE_KIND='photo'`, dòng 12 đăng ký provider.
- NX95 chủ đích đăng ký `tour`: `docs/NX95_REPORT.md:11` ghi **“features/svc_tour.js xuất SERVICE_KIND='tour', dùng registerServiceProvider”**; `server/src/game/v2/features/svc_tour.js:8` và dòng 31 thực hiện đúng hành vi đó.
- NX93 chủ đích đăng ký `repair`: `docs/NX93_REPORT.md:11` ghi **“svc_repair.js exports SERVICE_KIND='repair'”** và gọi helper đăng ký NXWg; `server/src/game/v2/features/svc_repair.js:7` và dòng 14 là nguồn hiện hành.

| Test đổi | Kỳ vọng cũ → mới | Vì sao đúng |
| --- | --- | --- |
| `NX91 normal enabled directory discovery links the real eat provider before serving requests` | `['eat','fleet_rental','ride']` → `['eat','fleet_rental','photo','repair','ride','tour']` | Đủ ba provider I1 và ba feature `svc_*` đã phát hành, theo discovery G0c và NX93/NX94/NX95. Test boot I1b hiện hành cũng kiểm inventory này qua ba thứ tự đăng ký. |

`server/test/nx91_lifecycle.test.js:36` thêm chú thích và cập nhật danh sách ở dòng 37. Vẫn dùng `assert.deepEqual` trên toàn bộ danh sách đã sort: provider thiếu hoặc dư đều làm test hỏng. Giữ kiểm đăng ký trùng tại dòng 25, bucket `eat`, readiness, các service cần có, identity counter adapter, HTTP 401 và timer về 0. Không thêm skip, điều kiện bỏ qua, dung sai hoặc kỳ vọng thay thế. Chỉ test bật V2 đổi; test tắt V2 giữ nguyên.

Không sửa mã chạy vì loại bỏ các provider hợp lệ sẽ vi phạm discovery và ý định các feature đã gộp. `shop4.js`, provider eat, paid-shift refusal, quy tắc tiền, asset và cấu hình giữ nguyên byte trên base. `KNOWLEDGE.md:1` và `KNOWLEDGE.md:2371` (nhật ký §10) ghi bẫy inventory tĩnh của test boot dùng toàn bộ thư mục thật. `boundaries.json` xác nhận ngoài comment/danh sách kỳ vọng, toàn bộ test giữ nguyên byte và không có diff production.

Các test liên quan chạy nối tiếp, từng tệp riêng, với Node `v24.21.0` và dependencies có sẵn. Các lệnh dưới đều chạy từ gốc repo; ô kết quả dùng **đạt / hỏng / skip**. Không chạy toàn bộ suite.

| Lệnh | Trước | Sau |
| --- | --- | --- |
| `cd server && node --test --test-concurrency=1 test/nx91_lifecycle.test.js` | 1 / 1 / 0, exit 1 | 2 / 0 / 0, exit 0 |
| `cd server && node --test --test-concurrency=1 test/nx91_eat.test.js` | 27 / 0 / 0 | 27 / 0 / 0 |
| `cd server && node --test --test-concurrency=1 test/nx91_solo.test.js` | 2 / 0 / 0 | 2 / 0 / 0 |
| `cd server && node --test --test-concurrency=1 test/i1b_providers.test.js` | 2 / 0 / 0 | 2 / 0 / 0 |
| `cd server && node --test --test-concurrency=1 test/i1b_boot.test.js` | 2 / 0 / 0 | 2 / 0 / 0 |

Tổng nhóm chuyên biệt: trước **34 / 1 / 0**, sau **35 / 0 / 0**; mọi lệnh sau sửa exit 0. Luồng ăn NX91 (gồm proof, replay, rollback, cap) và legacy paid-order refusal giữ xanh; boot I1b kiểm đủ provider trước listen trong ba thứ tự đăng ký và cleanup.

Các log trước/sau mang tên `<tên-test>-before.tap` / `<tên-test>-after.tap`; riêng tệp lỗi CI dùng `lifecycle-before.tap` / `lifecycle-after.tap`. `area-before.json` và `area-after.json` giữ lệnh, exit và counts từng tệp; `contract-evidence.txt` giữ trích nguồn đánh số dòng.

Bộ chọn ảnh hưởng chạy đúng `node /work/attach/primer/test_select.mjs --base 9a5443064d6c75d47db4c8accfbc937894befb87 --run`, chọn 33/1.412 tệp (`full=no`), exit 1; log `test-select.log`. Các nhóm: root/net 58 đạt/0 hỏng/1 skip; V2 187/0/0; Pages 48/0/4; nhóm khác 109/5/6; server 28/7/0. Dòng kết quả nguyên văn:

```text
TEST_SELECT pass=430 fail=12 files=33 ms=795100 skip=11
```

Năm lỗi của nhóm khác đều thuộc `tests/qa/nx153_telemetry.test.mjs`: targeted manifests (dòng 262), atomic ledger (297), concurrent duplicate/failed-start/crashed (309), process contenders/corruption (331), Windows/UNC paths (370). Cả năm đều không thực hiện được `git rev-parse 63f855fcbf65622f42e717c4e9eb816a7bc91f84^{commit}` vì thiếu commit lịch sử mà NX153 ghim ở dòng 16. `nx153-unchanged.json` chứng minh test, `ci_test_telemetry.mjs` và `phaseD/noibo_ci.mjs` nguyên byte so với base. Không sửa test/module ngoài phạm vi, không dựng lại commit thiếu.

Bảy lỗi server đều thuộc `server/test/nx152_workers.test.js`: sáu ca cần native uWS nhận `i1g_uws_unavailable` (dòng 165, 207, 226, 243); ca legacy ws không thấy action `catalog` trong capture (dòng 172). `nx152-unchanged.json` xác nhận test, bot harness và server main nguyên byte so với base. Không cài phụ thuộc hay đổi kỳ vọng/gate của NX152.

Đối chiếu hai tệp lỗi trên **snapshot ban đầu đã có sẵn**, bằng `node --input-type=module` gọi export nguyên bản `baseRerun('/work/repo', BASE, '/work/attach/primer/test_select.mjs', ['server/test/nx152_workers.test.js','tests/qa/nx153_telemetry.test.mjs'], {deadline:Date.now()+600000,perFileSec:240})` từ `accept_check.mjs`: cả hai trả `fail`, không lỗi helper/timeout/tệp chưa rõ. Kết quả ở `preexisting-base-rerun.json`; mã gọi ở `base-rerun-invocation.mjs`. Helper chỉ trả kết quả cấp tệp, nên không tuyên bố đối chiếu từng tên trong 12 lỗi. Đây là hai tệp đỏ cả ở base, ngoài phạm vi CIFIX31; target NX91 và bốn tệp chuyên biệt đều xanh sau sửa.

Các skip hiện tại là gate đầu vào tùy chọn `R0_OV`, bốn kiểm Pages cần Git object asset/audio và sáu kiểm orchestration riêng macOS. Không thêm skip. Không tuyên bố hiệu năng, GPU, deploy hoặc kiểm PostgreSQL nhiều kết nối; thay đổi chỉ sửa test và tài liệu. `git diff --check` đạt; phạm vi cuối đúng ba tệp: test lifecycle, KNOWLEDGE và báo cáo này.

Nghiệm thu sau commit dùng lệnh mặc định `node /work/attach/primer/accept_check.mjs --tag CIFIX31 --out /work/evidence/cifix31/accept.json`, không tắt test hoặc đổi bộ chọn. JSON và stdout bền vững ở `accept.json` / `accept.log`; nghiệm thu kiểm lại các tệp được chọn và đối chiếu lỗi trên base. GO ở đây dành cho hồi quy CIFIX31, không chứng nhận toàn bộ suite noibo xanh.

STATUS: GO
