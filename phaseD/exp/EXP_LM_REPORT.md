# EXP-LM — Công trình vùng mở rộng

Ngày 25/10/2026 · nhánh `d-exp-lm` · chỉ làm mã và dữ liệu, không mở trình duyệt/GPU, không gộp trước demo.

## Đã dựng

| Hạng mục | Dấu vết vị trí và tỷ lệ | Mô hình |
|---|---|---|
| Trung tâm thương mại | Footprint Overture Maps 2026-09-23.0, nguồn OSM, 31 đỉnh, khoảng 39.020 m², hộp bao 339 × 226 m, tâm vùng x≈0, z≈2830 | Khối theo đa giác thật, 3 dải cửa kính theo từng cạnh, mái bằng, sảnh và biển chữ chung. Cao 16,3 m là **ước tính**, vì nguồn không có `height`. Không dùng tên, logo hay màu nhận diện doanh nghiệp. |
| Hai tháp cao tầng Lê Hồng Phong | Footprint Overture/OSM 3.671 và 2.169 m², x≈2814–2936, z≈1279–1411; nguồn OSM ghi 39 và 45 tầng | Khối theo từng đa giác, nhịp kính/đố theo TIER. Cao 128,7 và 148,5 m = số tầng × 3,3 m, **ước tính** vì nguồn không ghi `height`. Không gắn tên thương hiệu. |
| Vòng xuyến Ngô Quyền | 7 way OSM trong `ROADS_DT`, giao Lê Hồng Phong–Đà Nẵng, tâm (1444, −441), tim đường cách tâm khoảng 25–55 m | Đảo trung tâm bán kính 14 m, bó vỉa, cây thấp và khối trừu tượng tự thiết kế; mặt đường/luồng giao thông dùng hệ thống đường hiện có. |

`BRIDGE_WAYS` hiện không có way cầu/cầu vượt gắn tên Nguyễn Văn Linh hoặc Lê Hồng Phong. Vì vậy không thêm cầu giả khi chưa có hình học và cao độ nguồn. Bộ cầu hiện có vẫn do `js/bridges.js` dựng.

Nguồn footprint Overture nằm trong `tools/ov_buildings.csv` của kho gốc, dữ liệu OSM way trong `js/mapdata.js`. Bản mã chỉ lưu tọa độ đã chiếu 1:1, làm tròn 0,1 m trong `js/lm/exp_data.js`; không phát hành ảnh tham chiếu. Vật liệu sử dụng canvas tự vẽ trong `js/lm/kit.js`, gộp theo material; bản nhẹ TIER 1 giảm số nhịp kính và chi tiết đảo.

## Kiểm tra

- `node --check`: sáu tệp `js/lm/` sửa/thêm đều qua.
- `node --test tests/exp_lm.test.mjs`: 2/2 qua; kiểm diện tích footprint, vị trí vòng xuyến so với way OSM và không suy diễn cầu.
- `node --import ./tests/net/register.mjs tools/lm_check.mjs expmall exptowers exproundabout --both`: cả 6 lần dựng qua; TIER 3 lần lượt 2.545 / 8.636 / 554 tam giác, TIER 1 1.915 / 1.636 / 154; 0 đỉnh xa, 0 hình suy biến; khoảng 4 / 3 / 1 draw call.
- `tests/pages` + `wave7`: 79 qua, 1 bỏ qua, 0 trượt (sau `npm ci --ignore-scripts` trong `tools/qa` để cài esbuild từ lockfile).
- `tests/net`: 435 test, 432 qua, 1 bỏ qua, 2 trượt. Hai trượt nằm ở `roadprobe` (đo 3,298 µs > 2 µs trên máy nhiều tác vụ) và mô phỏng giao thông 10 phút `traffic16_sim` (40 xe đứng >150 s). Các tệp EXP-LM không sửa roadprobe, traffic hay đồ thị đường.
- `npm test` máy chủ: không chạy, theo chỉ dẫn chỉ SO-9 chạy bộ này.

## Giới hạn

Chiều cao trung tâm thương mại và chiều cao mỗi tầng tháp là giả định hình khối. Chưa có đối chiếu hình trong game vì tác vụ cấm mở trình duyệt/GPU; cần kiểm góc nhìn và chồng lấn tại bước tích hợp sau demo.
