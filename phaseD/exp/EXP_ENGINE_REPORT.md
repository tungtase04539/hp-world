# EXP-ENGINE — 25/10/2026

Nhánh riêng `d-exp-engine`, từ `tonghop`. Không merge, push, phát hành, mở Chrome/trình duyệt hay gọi GPU. Không tác tử con. Đây là động cơ thử nghiệm sau cờ `?tiles=1`, mặc định TẮT; chưa phải chứng nhận mở rộng thành phố hoàn chỉnh.

## Đã làm

- `js/tiles/policy.js`: lưới 250 m, +X Đông/+Z Nam; vòng gần ưu tiên trước, hướng/tốc độ dự báo tối đa 350 m; ngoài vòng chi tiết giữ D13b.
- `engine.js`: hàng đợi cập nhật theo vị trí, một job; hủy ô không còn cần, bỏ kết quả muộn, retry tối đa ba lần/ô; admission theo chi phí dựng thực, dỡ ô ưu tiên thấp để nhận ô ưu tiên cao. Không cache dữ liệu ô đã dỡ.
- Budget TIER0/1/2/3: **4/9/16/25 ô; 120k/300k/700k/1.2m tam giác; 16/40/96/160 MiB**. Đây là budget bổ sung của ô chi tiết, không bao gồm lõi/HLOD, renderer, driver hay baseline Worker. Bộ nhớ là buffer + reserve dữ liệu JS (4× JSON), không phải phép đo heap/VRAM.
- Worker đọc trực tiếp **HPDT v1 Brotli** theo EXP-DATA `tools/tiles/format.mjs`, kiểm SHA-256, giới hạn nén 8 MiB và giải nén 16 MiB, timeout 30 s. Browser thiếu `DecompressionStream('brotli')` báo lỗi ô, giữ HLOD. Worker thường trú được dùng lại, chỉ terminate khi lỗi/hủy/dispose.
- Mesh gộp theo vật liệu, mái Earcut có lỗ sân, tường footprint, mặt đường, vỉa và mặt đứng bó vỉa. Tính normal ở Worker, transfer buffer. Mesh cắt theo bbox ô để các bản ghi nguồn được lặp qua seam không vẽ trùng. Props/cây instancing; hiện kit hình hộp sơ bộ.
- Dỡ owner: geometry, material, instance buffer owner, scene group và đăng ký đều có dispose/release; rollback nếu đăng ký lỗi. Test Three.js chỉ tạo đối tượng CPU và nghe sự kiện dispose, không tạo renderer/WebGL.
- Registry theo ô cho **collision, roadnet, traffic, NPC**. Traffic nhận descriptor đường đầy đủ (một chiều/làn/traffic rules), NPC nhận descriptor vỉa. Roadnet truy vấn mặt nhựa/vỉa và snapshot đường khử trùng bằng ID; collision polygon giữ sân rỗng và khử trùng bản ghi seam.
- `main.js`: khởi động sau Start, tick 0,25 s, va chạm riêng cạnh collider lõi; chân người theo mặt đường ô. Lõi `buildWorld` không bị sửa, không bị dỡ; ô giáp lõi shader bỏ phần trong bán kính 1.600 m. Solo chỉ qua ranh khi ô và các điểm cách 3 m đã thường trú, nếu chưa nạp thì giữ vị trí an toàn; giới hạn server online không đổi. Xe/giao thông cũ vẫn giữ cấu hình lõi.
- D13b được bổ sung mặt nạ tối đa 25 bbox cho **khối nhà HLOD** tại ô đã mount; dỡ ô khôi phục HLOD. Nền địa lý HLOD thường trú giữ nguyên. Không đổi hành vi shader mặc định khi không có `tiles=1`.
- Không sửa `mapdata.js`, `ASSETS_SHA`, không commit tile/nguồn/asset lớn.

## Kiểm tra Node

```powershell
node --loader ./tools/tiles/node_loader.mjs --test tests/tiles/*.test.mjs tests/horizon.test.mjs tests/horizon_city.test.mjs
node tools/tiles/engine_check.mjs C:/Users/Admin/hp-world-work/exp/out/detail-v1 C:/Users/Admin/hp-world-work/exp/out/engine-real-check.json
node --check js/main.js
```

**22 test đạt**, gồm 20 bước qua ô giả, cả bốn TIER và ba budget, hướng/tốc độ/thứ tự, tải muộn, lỗi/rollback/retry, cập nhật khi đang tải không trùng owner, Worker tái sử dụng/hủy, off không tải, courtyard, seam clipping, dispose, roadnet giữ một chiều/làn. Test trực tiếp handler Worker bằng Node xác nhận Brotli/hash/giới hạn bytes và transfer normal. Hồi quy HLOD cũng đạt. `node_loader.mjs` chỉ ánh xạ bare import `three` sang vendor, không cài dependency.

**Dữ liệu thật EXP-DATA đã thử**, không còn chỉ fixture: catalogue 735 ô, 20 ô liên tiếp `-14_-4` tới `5_-4`, 63 lượt nạp. TIER1 tối đa **9 ô, 18.047 tam giác, 4.888.432 B ước tính**; sau dispose **0 ô / 0 tam giác / 0 B / 0 lỗi**, bốn registry rỗng. Evidence ngoài Git: `C:/Users/Admin/hp-world-work/exp/out/engine-real-check.json`. Đây là hành trình CPU qua catalogue, chưa là hành trình người chơi render và chưa chứng nhận VRAM không rò.

Lượt đầu chạy test HLOD thiếu ánh xạ bare `three`; loader Node đã giải quyết, không sửa assertion. Một lượt đọc catalogue khi EXP-DATA còn ghi tệp thất bại; chạy lại sau khi xuất xong đạt, không bỏ qua lỗi trong audit.

## Phần còn lại trước khi gộp sau demo

1. EXP-DATA đóng gói tile + attribution vào **assets-storage**, thống nhất URL local/CDN/Pages và SHA tài nguyên tương lai. Runtime hiện mặc định đọc `/tiles/index.json` và `/assets_tiles/*.bin`; cần phục vụ thư mục ngoài Git tại hai URL này khi thử cục bộ. Chưa có tệp tile ở nhánh mã là chủ ý; bật cờ trên site hiện tại sẽ báo thiếu index và giữ lõi/HLOD.
2. Bộ mô phỏng traffic/NPC lõi chưa tiêu thụ registry để sinh tác tử vùng mới; API đăng ký/dỡ và dữ liệu đã có. Không tạo thêm một bản mô phỏng toàn lõi, không dispose material dùng chung của traffic hiện hữu. Xe cưỡi vẫn có giới hạn lõi.
3. Vỉa/bó vỉa mới là strip theo descriptor; cần trimming/union tại nút giao bằng roadnet hiện có. `junctions`, labels, water/landuse được giữ ở payload nhưng chưa dựng hình chi tiết riêng. Không suy cao độ cầu mới: roads có bridge/layer>0 bỏ qua mesh đất và roadnet mặt đất.
4. Thay hình hộp props/cây bằng kit hiện hữu và thêm mặt tiền theo loại nhà. Bản này chứng minh cơ chế gộp/instancing, chưa đạt chất lượng mỹ thuật của lõi.
5. Handoff hiện là bật/tắt mặt nạ bbox, chưa crossfade. Cần kiểm cảnh giáp lõi, đêm/mưa, trên cao, seam đường/nhà, shadow và chống pop bằng GPU khi máy được phép dùng. Core shader mask không dùng chung shadow depth custom shader vì ô mới chưa bật castShadow.
6. Kiểm UI khi ô lỗi/chậm, bền đường đi giữa lần unload, BFCache, traversal online theo hợp đồng server sau này. Không suy việc nới solo thành cho phép nới server.
7. Browser/GPU QA và số frame/call/heap/VRAM trên đủ TIER **chưa chạy theo lệnh cấm của chủ dự án**. Không đổi ngưỡng kiểm, không gọi diag/tour có mở trình duyệt.

Nguồn tile và ghi công: OSM/Overture ODbL, ESA WorldCover CC BY 4.0, theo `detail-v1/tiles/LICENSE.txt` của EXP-DATA. Không thêm tên thương hiệu, ảnh hoặc asset bên thứ ba.
