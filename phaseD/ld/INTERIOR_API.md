# Nội thất chung — hợp đồng tích hợp

`game.interior`: `places`, `active`, `snapshot`, `enter(place)`, `leave()`, `prefetch(place)`, `setQuanPlaces(stalls)`, `adopt({render,leave}|null)`, `transition(fn)`. `game.home` giữ nguyên API và toàn bộ dữ liệu/quyền LD-HOME. Đồ quán vẫn qua `net.quan` và kho LD-QUAN, không tạo sổ tiền trực tuyến riêng.

`net.interior(path,body,expectedAccount)` xác thực cùng net HOME. `POST /v1/interiors` nhận `join(location)`, `leave`, `poll`, `move(x,z,cell)`, `buy(item,requestId)`, `play(game,requestId)`, `use(item)`. Mọi trường thừa bị từ chối. Snapshot có roomId, location, shard, capacity, cell, people, items, phone, messages; poll 1.500 ms, lease 15 giây. Chat `/chat` có `{text}`, kiểm duyệt/caps/block và evidence audience như HOME; không phát qua street SAY.

Phòng công cộng: khóa transaction theo địa điểm trước chọn shard; 16 người/bản. Quán indoor: `quan:<owner UUID>` trên facade RB, thuê 5.000 khi đổi dạng; hai chủ có phòng khác nhau cùng cửa. `mode=cart|indoor|mall`, `facade=rb-ID` đi cùng lệnh QUAN `open`. Mua/nấu trong quán cần đúng room của chủ, không chỉ trùng tọa độ ngoài phố. Chủ poll duy trì lease, khôi phục đồ/stock vẫn qua LD-QUAN.

Migration152: bảng private `game.interior_*`, FK account cascade + runner forced RLS; cột mode/facade thêm bằng migration mới vào bảng player_quan hiện hữu. Không áp migration vào Supabase production trong lượt này. HTTP mới ngoài tick; cùng authority DB dùng được nhiều process, marker AOI RAM của session vẫn cần process giữ session.

TTTM: sáu cell, tầng dưới mua sắm/siêu thị/điện thoại, tầng trên ẩm thực/vui chơi/sân khấu. Chỉ một cell visible. Minigame có canvas thao tác, phí và tỷ lệ công khai, phần thưởng cosmetic do crypto RNG server; điểm thao tác không làm nguồn tiền. Đồ điện thoại có quyền sở hữu + áp dụng, nội thất/trang phục mở D1 wallet/fitting thật.

Bản đồ lấy `places` và chỉ đường bằng `setDestination`; thay vị trí tạm TTTM phải thay registry chung, không sửa mapdata.js. API bản đồ hiện hỗ trợ tọa độ, không phải teleport. C2 mở rộng địa điểm khi có đúng footprint Nguyễn Văn Linh/Lê Hồng Phong và kiểm tra lối bộ hành.
