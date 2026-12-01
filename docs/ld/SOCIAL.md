# LD SOCIAL · Sổ tay nhóm trước demo

## Luồng người chơi

Sổ tay D11 chỉ khởi tạo khi `dot2` có `net`. Mục Nhóm cho phép xem thành viên thật và lời mời từ `/v1/platform/party*`, nhận/rời nhóm 2–4 người, mời bằng mã tài khoản. Nút ven hồ Tam Bạc và quảng trường Nhà hát lấy tọa độ từ `LANDMARKS`, rồi gọi `setDestination` của Map2 và `openPhone('maps')`; Hội mở bằng `openPhone('club')`. Không thêm điểm dịch chuyển. Gợi ý đi dạo, chụp ảnh, vẫy tay. Động tác vẫn qua EMOTE/interact và luật server; không mở mic tự động.

Danh sách bạn bè, nút chặn theo `fno`, và quyền hiển thị online/khu vực/lời mời trà đi qua `social.http` đã có. Nếu API nhóm/bạn bè lỗi, giao diện báo lỗi và không giữ danh sách giả. Server giữ luật tình bạn, chặn hai chiều, tuổi, riêng tư và thành viên Hội.

Tin mới, Hỏi đáp, Lỗi đã biết và Thông báo đọc bốn endpoint D11 hiện có. Poll mỗi 30 giây chỉ cập nhật ticker, nhóm và badge; không mở dialog và không đổi focus. Tin mới được đánh dấu đã đọc trên thiết bị theo `id+revision` khi người chơi chọn trang Tin mới. Dữ liệu không chép vào production DB.

## Nội dung mẫu và nhịp vận hành

Tin mẫu chỉ nên đặt trong fixture thử nghiệm: “Cuối tuần gặp nhau bên hồ Tam Bạc, cùng đi dạo một vòng.” / “Meet by Tam Bac Lake this weekend for a walk.” Đây không phải sự kiện hoặc phần thưởng được hứa hẹn. Mỗi ngày dành khoảng 10 phút đọc góp ý; chọn lỗi cần sửa, ghi phiên bản và lỗi đã biết khi có thay đổi. Không cam kết phát hành hằng ngày.

## Còn phụ thuộc tích hợp

`club` phải được C2 đăng ký vào registry trước khi nhấn Mở Hội. Mục nhóm không tự tạo app Hội. Quyền mic D10 và điều kiện tuổi vẫn do server quyết. Kiểm thử trình duyệt dùng dữ liệu fixture; lượt hai client với gateway thật cần C2/owner xác nhận trong bản gộp.
