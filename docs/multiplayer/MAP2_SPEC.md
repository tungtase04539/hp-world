# BẢN ĐỒ V2 — đặc tả triển khai (24/10/2026)

## Hợp đồng

- Tọa độ `[x,z]` là mét thật, `+x` Đông và `+z` Nam; nguồn nền là `ROADS_DT`, `WATER`, `PARKS`, `BUILDINGS`, `STREETS`, `LM` từ OSM và footprint đã dựng. Ghi công © OpenStreetMap contributors (ODbL) trong bản đồ lớn.
- `js/map2/index.js` là API Đợt 3: `addPoint({id,x,z,label,layer,found})`, `removePoint(id)`, `setDestination({x,z,...})`, `clearDestination()`, `registerLayer(id,{label,draw,enabled})`, `unregisterLayer(id)`, `setTravelSpeed(kind,mps)`, `openMap()`, `closeMap()`. Tọa độ được kiểm tra hữu hạn và trong vùng chơi; điểm sưu tầm `found:false` không hiển thị.
- Bản đồ nhỏ xoay theo hướng nhìn mặc định, Bắc trên có thể bật; lúc di chuyển nhanh tăng bề ngang quan sát. Bản đồ lớn mở bằng M hoặc chạm bản đồ nhỏ, kéo/chụm/cuộn để di chuyển và zoom; tìm đường, địa danh, loại quán; lớp bật tắt và chú giải. Hai bảng dùng cùng đường đi và ghim.
- Nền bản đồ vẽ vào các ô canvas 512px theo kiểu `sạch` hoặc `giấy Cảng`, ngày/đêm; nhà lấy footprint thật đang dựng (`fabricData`) khi có. Bộ đệm LRU giới hạn 12 ô ở TIER ≤ 1, 36 ô ở TIER cao hơn. Lớp động không nằm trong ảnh nền. Không tạo thêm WebGL draw call. Chất lượng địa hình/đồ họa thế giới vẫn theo `TIER`, không theo cảm ứng.
- Đi bộ dùng đường phố và lối đi `w`, xe dùng p/s/t/r, thuyền dùng đa tuyến trên polygon nước. A* loại bỏ cạnh không đúng phương tiện, không nối cầu khác tầng. Vệt chỉ dẫn phía trước là mũi tên canvas nhỏ gắn vị trí màn chơi và có công tắc tắt; chỉ dẫn rẽ, ETA và tìm lại khi lệch đường. Tốc độ là tham số, Xe v2 có thể thay.
- Mỗi máy giữ tối đa 12 ghim (màu, ghi chú tối đa 80 ký tự) trong localStorage. Chia sẻ ghim chỉ khi có mạng, tới bạn đã chọn; máy chủ xác thực cả hai phía và đọc nhóm tuổi từ CSDL. Theo ma trận Đợt 1: dưới 16/tuổi không rõ không gửi hoặc nhận tọa độ chính xác, mọi trường hợp bị chặn hoặc hết quan hệ bạn bè đều từ chối. Không đưa ghi chú tự do của ghim lên mạng.
- Vùng chưa khám phá phủ mờ theo ô 120 m, ghi lại khi người chơi đi qua. Lớp vật sưu tầm hiện khi `found:true`; API để Hộ chiếu Hải Phòng dùng sau.

## Kiểm nhận

- Node: A* đi đúng lớp/khác tầng, tìm kiếm tiếng Việt bỏ dấu, ma trận tuổi ghim, phép xoay/zoom thuần. `node --check`, net/pages/wave7/server tests, diag và mp2_nonet full/lite xanh (ngoại lệ SO-9 đã biết).
- Ảnh GPU qua `gpulock`: lớn sạch/giấy ngày/đêm, nhỏ xoay và tuyến, vệt chỉ dẫn, chạm 390×844. Perf A/B cùng phiên trên iGPU+dGPU: draw call tăng tối đa 3%, hpReady tăng tối đa 0,3 s; không tăng bất hợp lý JS phát hành.
