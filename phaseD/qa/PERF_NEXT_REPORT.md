# PERF-NEXT — bản sau phát hành

Nhánh riêng `perf-next`, nền `tonghop d3f9fbf8`. Không gộp/phát hành/push/deploy.

## Phương pháp

- Đọc CLAUDE, KNOWLEDGE (device/TIER, gpulock, D13), `docs/perf/CULLING.md`, báo cáo C1B và yêu cầu C2P. C1B không có phép đo perf; D13 chưa đạt, giữ các cờ thử nghiệm tắt. Chưa có báo cáo C2-P cuối tại thời điểm bắt đầu.
- 1280×720, seed26010, thời tiết clear, khóa auto quality; camera ở Nhà hát (-10,7;75,6), Tam Bạc (-909,6;339,3), chợ (-1179,8;150,6). Ngày13,2h/đêm21,6h, TIER1/2/3 qua qaTier. Dân NPC4 mới, giao thông và Trải nghiệm đều hoạt động. Cảm ứng không quyết định TIER.
- Mỗi cảnh: chờ6s, CPU profile + native rAF4s;20 phép render toàn pipeline riêng với CPU submit và EXT_disjoint_timer_query_webgl2. Đọc calls/triangles đồng bộ trước await. Những phép render thêm không phải thời gian CPU toàn frame. p95 ngắn chỉ là thăm dò.
- GPU thật ghi từng hàng `__hp.tier`/`__hp.gpu`: RTX4060 và Radeon890M. Chạy openGame/gpulock, nhả khóa giữa các TIER; mỗi lease giới hạn14phút. Cổng10800; server/Chrome chỉ thuộc runner. Hai khe dGPU bị QA khác giữ sau baseline: dừng waiter của mình, dùng iGPU, không tác động khóa/tiến trình khác.
- Asset cache cục bộ `npc4prod-pages`, assetsSha `6fc748d06e09e28d3bfd5fd3ca66cc2aaec644ae`, trùng js/assets.js. Server ưu tiên mã nguồn worktree, chỉ fallback tài sản thiếu. Không tải/đổi asset phát hành.
- Máy dùng chung với QA khác: số live trước/sau có nhiễu CPU/GPU, quần thể chuyển động khác nhau; không suy phần trăm tăng FPS từ hai lượt ngắn.

## Gói1 — bộ đệm gom/chọn NPC và thống kê

Giữ nguyên thứ tự named→previous→ô không gian, stable sort, ưu tiên tương tác, hạn mức, LOD, vật liệu, animation và mô phỏng. Dùng dấu Symbol nội bộ + mã lượt để khử trùng, tái sử dụng pool/candidates/ordered/previousActive; gộp các lượt đếm trạng thái, model, người đi và tính bộ nhớ template một lần. Không thêm Symbol vào dữ liệu JSON lưu tiến độ.

Đối chứng trên18 quần thể thật xuất từ game:1.613/3.757 actor, pool120–369;9lượt xen kẽ A/B ×3.000 lần/cảnh. Trung vị chi phí **riêng bước gom/chọn** 0,013579→0,009965ms (**−25,62%**), mọi cảnh giảm8,76–38,75%. Mọi danh tính/thứ tự/ưu tiên tương tác trùng tuyệt đối. Đây là lợi ích nhỏ ở toàn frame, không phải tuyên bố FPS tăng25,62%. Loại biến thể tái dùng Set chậm hơn trước khi chốt.

Hồi quy bổ sung kiểm nhảy camera, actor named được đưa tới vị trí kể chuyện, ngưỡng84/144m, stable ties, hết ngân sách, tương tác và nhiều controller dùng chung actor. Kết quả test và ma trận cuối ghi dưới đây khi hoàn tất.

## Hồ sơ trước sửa

Đã có36 cảnh trước sửa (18/GPU),0 lỗi JS/HTTP. RTX4060: Nhà hát ngày TIER1 calls560, GPU p50 5,503ms, CPU submit p50 8,200ms; Tam Bạc ngày calls900, GPU7,633ms. Hồ sơ cộng gộp: projectObject4,38%, renderBufferDirect4,03%, updateMatrixWorld3,03%, traffic.update3,00%, stepAgent2,28% self sampled time. Các native/driver và `(program)` có phần chi phí không quy về JS cụ thể.

Có stall first-use `getProgramInfoLog` dù đã chờ6s; clone/stream actor vẫn có thể tạo shader sau boot. Chưa sửa bằng cách bỏ chẩn đoán shader hoặc hạ chất lượng. Texture upload/GC được lưu trong CPU profiles; không có trace upload/WDDM đủ để quy hết stall cho chúng. Heap JS không phải VRAM. Không nhận lợi ích GPU/draw call cho gói1.

## Bằng chứng và tái chạy

Bằng chứng lớn ngoài Git: `C:/Users/Admin/hp-world-work/phaseD/qa/perf-next/`: before.json (RTX), igpu-before.json, CPU profiles, actor fixtures, PNG TIER3, bookkeeping-bench.json/log, cpu-hotspots.json. `after` đang là lượt thăm dò trong quá trình chỉnh công cụ; không dùng để chứng nhận một bộ mã nguồn thống nhất. Ma trận cuối sẽ mang nhãn `final-*` và hash nguồn.

Chạy `HPW_GPU=igpu|dgpu PERF_PHASE=<nhãn> bash tools/qa/perf_next.sh`; đối chứng mã NPC cũ bằng `PERF_SOURCE=before` (snapshot npc4-before.js trong thư mục bằng chứng). `PERF_TIERS=1,2,3`, `PERF_PORT=10800..10819`. Benchmark không cần GPU: `PERF_BENCH_PREFIX=igpu-before-t node tools/qa/perf_next_bench.mjs`.

Trạng thái: đang kiểm gói1 và thăm dò bỏ xử lý batch rỗng; chưa tuyên bố tối ưu tối đa hoặc nghiệm thu perf bản phát hành.
