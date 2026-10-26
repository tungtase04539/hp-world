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

Hồi quy bổ sung kiểm nhảy camera, actor named được đưa tới vị trí kể chuyện, ngưỡng84/144m, stable ties, hết ngân sách, tương tác và nhiều controller dùng chung actor. Gói1 commit `9f693b0e`; cả hai gói có tổng22 kiểm thử đạt.

## Gói2 — chỉ upload prefix instance đang dùng

`npc4_batch.js` đánh dấu vùng0..count của ma trận, màu và thuộc tính NPC; bỏ dirty buffer khi count0. Khi số lượng tăng, upload toàn bộ prefix mới để không giữ slot GPU cũ. Tái dùng bản ghi updateRanges qua WeakMap, không tạo bản ghi mới mỗi thuộc tính/khung. Giữ nguyên visibility, capacity, LOD, hình học, texture, shader, nhịp AI/mixer, bóng và hậu kỳ.

Đo trực tiếp bufferData/bufferSubData trong cùng snapshot ở12 cảnh TIER3 (6/GPU): **107.264–110.576→8.064–17.152 byte/lượt**, giảm84,49–92,48%, p50 giảm**89,33%**. Đây là lượt ép dirty các batch NPC cùng lúc; không phải byte/frame trung bình hay VRAM tiết kiệm. Bộ đệm GPU vẫn giữ nguyên capacity. CPU submit của phép thăm dò không giảm ổn định (trung vị13,90→13,90ms); không nhận lợi ích FPS/GPU-time từ số byte này.

So ảnh cùng snapshot, không chạy AI/rAF giữa A/B; ghim performance.now riêng trong phép so vì cây/fade đọc đồng hồ ở onBeforeRender, rồi khôi phục trong finally. **12/12 cặp TIER3:0 kênh màu thay đổi, maxDelta0**, đã xem tờ ảnh iGPU. Đối chứng A/A có thể dao động1đơn vị ở vài kênh, nhưng các cặp prefix cuối đều khớp tuyệt đối. Dữ liệu ảnh gốc và cây/người/xe đều giữ nguyên.

**Loại thử nghiệm ẩn batch rỗng:** thăm dò đầu có khác silhouette người xa khi đổi visibility của batch count0, trong khi A/A không có sai khác lớn. Không đưa đổi visibility vào mã chạy thật. Các lượt `after`, `probe-base`, `probe-control`, `probe-prefix` là thăm dò, không nhập vào ma trận cuối. Không tắt chẩn đoán shader để lấy số đẹp.

## Hồ sơ trước sửa

Đã có36 cảnh trước sửa (18/GPU),0 lỗi JS/HTTP. RTX4060: Nhà hát ngày TIER1 calls560, GPU p50 5,503ms, CPU submit p50 8,200ms; Tam Bạc ngày calls900, GPU7,63ms. Hồ sơ cộng gộp: projectObject4,38%, renderBufferDirect4,03%, updateMatrixWorld3,03%, traffic.update3,00%, stepAgent2,28% self sampled time. Các native/driver và `(program)` có phần chi phí không quy về JS cụ thể.

Có stall first-use `getProgramInfoLog` dù đã chờ6s; clone/stream actor vẫn có thể tạo shader sau boot: tổng self sampled0,694s RTX/0,975s iGPU trong18 profile/GPU. GC self sampled0,201s/0,184s. Đây là tổng mẫu, không phải độ dài một stall hoặc p95. Chưa sửa bằng cách bỏ chẩn đoán shader hoặc hạ chất lượng. Texture upload/GC được lưu trong CPU profiles; không có trace upload/WDDM đủ để quy hết stall cho chúng. Heap JS không phải VRAM. Không nhận lợi ích GPU/draw call cho gói1.

## Kiểm chứng cuối

- **72 cảnh chấp nhận:**36 trước +36 sau, cả hai GPU ×3 TIER ×3điểm ×ngày/đêm;0 lỗi JS/HTTP. Mọi cảnh bật NPC4 thành công, modelFailures0, có xe và Trải nghiệm, đủ20 mẫu GPU hợp lệ/cảnh.
- Các lượt `final-igpu`/`final-dgpu` có cùng hash nguồn và khớp checkout. Metadata HEAD `9f693b0e` là commit gói1; hash từng file ghi nhận cả patch gói2 đang đo trước commit. Hai helper không tạo mesh/UUID và không tiêu thụ Math.random, giữ dòng entropy quần thể.
-22/22 kiểm thử: frame scratch3, batch2, adapter2, catalog4, policy10, rider1. Test rider được nối helper thật + InstancedBufferAttribute thật, giữ mọi assertion 3D/rider/passenger và hạn GLB.
- Ma trận live bên dưới cho thấy nhiều cảnh sau chậm hơn khi tải QA tăng. Không quy biến động đó cho tối ưu hoặc tuyên bố FPS/SLA đã đạt; phép đo máy yên, phiên dài, điện thoại thật và shader/texture/WDDM sâu chưa được chứng nhận trong công việc này. Hai lợi ích được nhận là chi phí gom/chọn và byte upload, cùng bằng chứng tương đương kết quả/ảnh.
- Không thay merge/culling D13, không cache dynRoots theo child count (thay sprite cùng số con có thể làm sai ma trận), không đổi chất lượng để giảm call/tri. Draw submission/ma trận/giao thông và first-use shader vẫn là điểm nóng cần phép đo tách biệt trước khi sửa lớn hơn.
- `openGame.close()` trong finally đã đóng Chrome/nhả khóa mỗi TIER; server HTTP đóng trong finally. Lượt cuối dùng10800 (iGPU),10801 (dGPU), không push/deploy/gộp vào bản phát hành. Kiểm dọn tiến trình được lưu riêng với bằng chứng cuối.

## Bằng chứng và tái chạy

Bằng chứng lớn ngoài Git: `C:/Users/Admin/hp-world-work/phaseD/qa/perf-next/`: before.json (RTX), igpu-before.json, final-igpu.json, final-dgpu.json, final-summary.json, final-matrix.md, CPU profiles, actor fixtures, PNG TIER3, final-igpu-image-pairs.jpg, bookkeeping-bench.json/log, cpu-hotspots.json. Không dùng lượt thăm dò làm bằng chứng mã nguồn thống nhất.

Chạy `HPW_GPU=igpu|dgpu PERF_PHASE=<nhãn> bash tools/qa/perf_next.sh`; đối chứng mã NPC cũ bằng `PERF_SOURCE=before` (snapshot npc4-before.js của nền d3f9fbf8 trong thư mục bằng chứng). `PERF_TIERS=1,2,3`, `PERF_PORT=10800..10819`. Benchmark không cần GPU: `PERF_BENCH_PREFIX=igpu-before-t node tools/qa/perf_next_bench.mjs`. Tổng hợp/hash: `node tools/qa/perf_next_report.mjs`.

Trạng thái: hoàn tất2 gói tối ưu đã đo và giữ chất lượng; **chưa chứng nhận FPS toàn game hoặc tuyên bố đã tối ưu tối đa** trên máy dùng chung.

## Ma trận live trước/sau

A/B dưới đây là hai lượt sống khác thời điểm, không phải thí nghiệm nhân quả yên máy. Calls đổi nhẹ theo quần thể di chuyển; mỗi GPU timer chỉ20 mẫu. p95 và triangles/heap đầy đủ nằm trong JSON gốc.

### 890M

|TIER|Cảnh|Giờ|rAF p50 ms A→B|CPU submit p50 ms A→B|GPU p50 ms A→B|Calls A→B|
|---|---|---|---:|---:|---:|---:|
|1|opera|day|13.50→14.90|5.60→6.50|3.95→4.78|560→560|
|1|tambac|day|17.80→19.30|8.30→11.90|6.99→8.30|903→900|
|1|market|day|14.30→22.00|7.50→11.70|5.32→8.32|779→774|
|1|opera|night|15.30→18.50|7.60→9.60|5.35→6.83|580→577|
|1|tambac|night|18.20→22.90|7.60→14.60|6.64→11.87|922→926|
|1|market|night|17.00→21.20|10.90→12.00|7.36→8.42|794→801|
|2|opera|day|21.40→24.20|9.70→12.40|7.86→15.22|506→503|
|2|tambac|day|18.10→23.70|7.80→13.20|7.76→15.74|696→696|
|2|market|day|19.30→23.20|10.40→13.20|7.94→14.19|603→603|
|2|opera|night|20.80→25.10|10.40→12.00|9.30→13.57|528→523|
|2|tambac|night|24.60→22.40|15.50→11.80|11.94→13.00|724→716|
|2|market|night|19.80→24.30|9.10→14.20|8.24→13.54|623→623|
|3|opera|day|24.10→50.40|7.10→16.50|7.53→18.59|508→497|
|3|tambac|day|24.00→32.70|12.30→15.90|10.16→19.06|702→696|
|3|market|day|27.30→35.10|13.40→14.50|11.96→17.39|615→624|
|3|opera|night|26.20→33.70|11.60→11.80|11.39→16.33|541→539|
|3|tambac|night|26.40→32.30|15.40→15.50|12.29→17.41|720→720|
|3|market|night|24.50→34.70|13.80→16.60|12.77→17.34|637→642|

### RTX4060

|TIER|Cảnh|Giờ|rAF p50 ms A→B|CPU submit p50 ms A→B|GPU p50 ms A→B|Calls A→B|
|---|---|---|---:|---:|---:|---:|
|1|opera|day|15.30→30.80|8.20→12.30|5.50→9.47|560→560|
|1|tambac|day|18.80→30.90|9.40→16.40|7.63→13.67|900→904|
|1|market|day|18.40→28.80|11.00→16.90|8.08→12.73|780→774|
|1|opera|night|16.80→27.10|10.00→11.40|7.35→9.21|578→579|
|1|tambac|night|20.20→28.80|9.40→15.40|7.85→10.41|921→922|
|1|market|night|20.40→24.70|11.70→12.10|8.61→9.29|794→796|
|2|opera|day|18.70→29.10|9.00→11.60|7.17→7.88|506→506|
|2|tambac|day|19.70→21.80|10.20→13.30|8.66→11.90|696→696|
|2|market|day|18.30→29.80|9.00→10.20|6.45→8.07|603→610|
|2|opera|night|16.60→24.30|7.10→11.40|6.56→10.04|530→526|
|2|tambac|night|17.20→30.30|10.60→15.00|8.32→11.70|723→718|
|2|market|night|17.90→24.50|8.20→11.90|6.50→8.56|622→622|
|3|opera|day|16.70→21.90|7.40→10.20|6.05→8.92|508→505|
|3|tambac|day|18.30→21.40|10.90→13.20|8.64→11.48|702→703|
|3|market|day|18.80→22.20|9.10→12.30|6.30→9.05|614→627|
|3|opera|night|18.00→23.10|5.60→11.10|5.27→9.75|534→539|
|3|tambac|night|19.40→23.20|8.90→13.50|7.59→12.05|723→711|
|3|market|night|20.40→23.60|10.50→12.60|8.62→10.59|642→641|
