## NX23 (2026-11-09)

- `waitClose` trong `server/test/helpers/client.mjs` chỉ xác nhận close ở client. Loopback transport `ws` đã quan sát client close 1008/4006 trước callback close phía server, lúc stats còn `{open:1,perIpKeys:1}`; sau callback stats về `{open:0,perIpKeys:0}`. Không suy ra rò tài nguyên từ thứ tự này.
- Test netprobe phải đăng ký `waitClose` trước send/close, kiểm mã/lý do ở client riêng, rồi chờ barrier có hạn chót đơn điệu và báo stats cuối. So cả `open` và `perIpKeys`: đóng hết chờ `{0,0}`; nhường một slot trong nhóm cùng IP đang đủ `MAX_PER_IP` chờ `{MAX_PER_IP-1,1}`, mở lại chờ `{MAX_PER_IP,1}`. Không chờ zero khi các socket anh em còn mở, không đoán bằng sleep 100ms. Giữ barrier trong fixture test NX23, không đổi hợp đồng helper dùng chung.
