# Thoại tối 26/10/2026

Trạng thái đã chọn: **thoại sắp mở**, game/chat vẫn hoạt động. Đây là phương án dự phòng, không phải chứng nhận bản online đầy đủ hay thoại hai chiều.

## Cấu hình

Giữ `HP_VOICE_ENABLED=false`, `HP_VOICE_LOCAL_TEST=false` cho cả `server/docker-compose.yml` và `server/docker-compose.supabase.yml`. Hai file ghim local-test=false; biến bật thoại lấy từ môi trường chạy Compose / file nội suy Compose, mặc định false. Chỉ đặt trong `env_file` của container không còn ghi đè được mặc định này.

Không cần cổng media/TURN cho chế độ tắt. Giữ nguyên đường game HTTPS/WSS qua Cloudflare Tunnel; không mở router/firewall, không dùng khoá bên ngoài. Không đổi các cổng game/admin production. Dải 11660–11679 chỉ dành cho QA G2.

## Vì sao không mở SFU tự host ngay trên tunnel hiện có

Compose hiện có game/db/portal và profile cloudflared, không có dịch vụ SFU hoặc TURN. Provider `server/src/game/voice.js` và client `js/voice/cloudflare.js` chỉ triển khai API Cloudflare Realtime; `local-direct` là chế độ QA loopback, không phải SFU. Không thể thay endpoint bằng một SFU khác mà vẫn giữ nguyên giao thức.

Tunnel HTTP/WSS hiện có chỉ phục vụ signaling/game, không phải proxy ICE/WebRTC media hoặc TURN. Một SFU tự host cần đường media công khai tới SFU và TURN có chứng chỉ, thông tin xác thực ngắn hạn, advertised address và firewall phù hợp. Cổng thường gặp là TURN UDP/TCP3478, TLS5349 hoặc TLS443 trên endpoint riêng, cộng dải relay/SFU tùy sản phẩm; **đây không phải cấu hình đã cài hay chỉ dẫn mở các cổng đó tối nay**. TURN/TLS trên443 vẫn cần ingress TCP phù hợp, không tự đi qua public HTTP Tunnel. Mô hình repo hiện cấm publish dịch vụ ra Internet/LAN ngoài tunnel; chưa có ingress media thay thế được kiểm chứng.

## Hành vi an toàn

Máy chủ gửi `voice.policy.available=false` khi cờ triển khai tắt hoặc không có provider dùng được. UI hiện “Thoại sắp mở” / “Voice is coming soon”, mic/gọi bị vô hiệu. Client không xin quyền microphone, không tạo kết nối media; reconnect nhận lại chính sách tắt. Không có ICE host được truyền trong chế độ này vì không có phiên media. Khi dịch vụ có sẵn nhưng tài khoản bị giới hạn tuổi/tin cậy, UI vẫn dùng thông báo giới hạn riêng.

Trước khi bật sau này phải kiểm âm thanh giả lập hai chiều 2–4 client qua SFU thật, PTT, mute/block, reconnect, ICE host/raddr và hai mạng/thiết bị thật. Không suy ra các mục này từ kiểm tra cờ tắt hoặc WebRTC direct cục bộ.

## Kiểm tra

`bash tools/qa/g2_voice.sh` dùng gpulock, bốn context browser, diag lite/full và smoke đi bộ bằng bàn phím; tự đóng Chrome/server. Bằng chứng ở `phaseD/c2/g2-voice-evidence` ngoài worktree. Unit: `node --test server/test/voice.test.js tests/net/voice_client.test.mjs`. Bộ máy chủ cần `NODE_OPTIONS=--import=file:///.../tools/qa/g2_voice_ports.mjs` để giữ dải cổng G2 và chạy tuần tự, không chạy hai bộ server cùng lúc.
