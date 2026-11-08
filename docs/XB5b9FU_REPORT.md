# XB5b9FU — alias/coverage và ngân sách T0/T1

Đang thực hiện. Preconditions nội dung đạt; đã đọc primer, CLAUDE, mục KNOWLEDGE và báo cáo XB5b9. Bằng chứng: `/work/evidence/xb5b9fu/`.

Task 1 đã đo trên toàn world thực: chỉ trim các dây `restored` ở T0/T1, không thay dây cũ, không đổi T3/T2/T2M, seed hoặc SESSION_LIMITS. 13.928 camera mỗi profile: T0 base/candidate 461/461 góc vượt, worst submitted 42.068/42.068; T1 3/3, worst submitted 59.080/59.080; không có ID góc vượt mới. T3/T2/T2M 0 góc vượt, stream hashes giữ đúng báo cáo XB5b9. Các inherited overruns vẫn thuộc XB5b6.

Full-state capture dùng build thật và `buildWireMeshes` thật. Mọi old-stream hash, tam giác/bounds của 95 wire cell trùng fixture gốc. `budget_comparison.json`, `budget_[arm]_[profile].json.gz`, `wire_id_audit.json.gz` là số đo mới. Bảng gốc ngoài repo chưa được cung cấp; sweep mới tái hiện đúng số góc/maxima đã ghi, không giả nhãn tệp cũ. Fixture dùng chung bảng tọa độ float64 để giữ kích thước nhỏ, không mất dữ liệu.

Official game-shot T1 vào game, 0 pageerror/console error, 0 request JS/GLB hỏng, ảnh không trống; CPU SwiftShader không dùng đo perf.

Input không chứa runner/cameras/legacy archive ngoài repo của XB5b9. Đã khôi phục chính xác legacy props SHA-256 `22a5b183355fb6cc236bf963a0291b494d26bbf6606855f6975a026bcfb1ee5a` và cameras.json SHA-256 `ba96b3521da496b861c855985ae3331114896e03933dca7bee3725514e54ad1e` bằng nguồn đã pin; `measureWireAlias` vẫn SHA-256 `bb597bbabb50b70d05128dac62ef8e4dba946c8d67f0d237a87cd54ad4b50caf`. Runner cũ không thể đọc trực tiếp; đang kiểm lại wrapper từ source `street_shots.mjs` nguyên bản.

Named test trước sửa: 6 pass / 2 fail, không skip/TODO. Test Task 1 và CPU follow-up đang chạy; chưa nhận alias/coverage PASS.

Vòng thử đầu: target tangle-1 tới max authored (+504 T3/+138 T2/+9 T2M); near 1,75 px, fringe +6 px toàn bề ngang, normal theo phép chiếu. Năm tỷ lệ mới A/C: T3 C2 1,218/1,317; tangle_1 0,335/0,984; tangle_2 0,987/1,337; tangle_3 0,571/1,246; T1 C2 0,953/1,386. Không pose nào đạt AND. Các hàng thô giữ trong `metric/` và `trial1_metric_comparison.json`; đang kiểm biến thể nội suy và mép nối, không nhận GO từ lượt thử này.

Target-max sweep 13.932/13.928/13.928/13.929/13.928 camera T3/T2/T2M/T1/T0: worst submitted 259.344/215.300/118.976/59.080/42.068; excess 0/0/0/3/461, new excess IDs đều rỗng. Số đếm offline khớp frameStats browser ở năm pose. `oldWireChanges=[]`, item/collider hashes không đổi. T3 mới 31.987 dây, hash `5fbcfa2cf9970d1217b023a95ac0b8b73eee38442fa309a1cf4732f725130012`; T2 29.735 hash `e66319c74f88112b575d34fab5ef2a162d5fec67a5af9a515ff7c3a15ce38cd0`; T2M 23.601 hash `89623b977e2e7eb0d0d6d26aae50fb01e7c44002faa84f73703c1e451c0f1e03`. Các hash này là checkpoint đang thử, sẽ chốt ở cuối.

Existing street/GLSL/XB5b1: 43 pass, 0 fail/skip/TODO. Named sau target-max: 7 pass, 1 fail (CPU chưa đạt/còn thiếu PC), không skip/TODO. Fixture hiện ~58 KB.

STATUS: PARTIAL — đang đo biến thể alias/coverage và PC 1280×720; Task 1 đã đạt.
