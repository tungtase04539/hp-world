# LD-FEEDBACK — người chơi và ca trực demo

## Người chơi

Nút **Góp ý / Báo lỗi** chỉ xuất hiện trong phiên online; trên điện thoại, mở nhóm HUD biểu tượng lưới bên phải để thấy nút. Chọn Lỗi, Ý tưởng hoặc Khác; nhập mô tả và các bước tái hiện. Khi bấm gửi, client dùng API D2 `/v1/demo/feedback`, kèm vị trí/hướng, phiên bản, TIER/GPU, mã chẩn đoán được lọc và lỗi JS gần nhất. Ảnh JPEG của game chỉ kèm khi ô ảnh được chọn. Ảnh không chụp được thì không gửi thiếu ảnh âm thầm: thông báo cho người chơi thử lại hoặc bỏ chọn ảnh. Không dùng `/v1/feedback/image` cho luồng D2; không có signed URL nào trong payload hay UI.

Bản nháp chỉ ở RAM của phiên tab hiện tại, giữ qua đóng/mở dialog và các trang Cài đặt dữ liệu/Khảo sát. Khi offline, nút gửi không gọi API và người chơi phải tự bấm lại sau khi online. Một request đang bay chặn doubleclick. API D2 không nhận idempotency key: timeout/lỗi mạng/500/mất receipt có kết quả **chưa rõ**; nút đổi thành “Gửi lại (có thể trùng)”. Không cam kết exactly-once. 400/401/429 có thông báo riêng; 401 cần đăng nhập lại, 429 cần chờ. Không lưu nháp vào localStorage.

Không nhập chat, mật khẩu, token, mã khôi phục hoặc dữ liệu riêng tư vào mô tả. Client chỉ tự đính kèm mã chẩn đoán theo allowlist, bỏ dòng liên quan chat/mic/khóa; không bật mic theo góp ý. Quyền thu thập sự kiện chi tiết vẫn opt-in riêng; tắt đồng ý xóa hàng đợi local và phiên server theo hợp đồng D2. Khảo sát 4 câu giữ quy tắc một lần hiển thị/ngày Việt Nam. Link cộng đồng chỉ hiển thị khi server trả HTTPS được cấu hình; không tự điền Zalo/Discord.

## Checklist người trực (dữ liệu fixture trước demo)

1. Vào admin hiện có, tab **Góp ý**, đọc `/admin/api/demo` với phiên quản trị. Chỉ đọc dữ liệu fixture trên môi trường thử; không truy cập dữ liệu người chơi thật khi kiểm job này.
2. Mở `/admin/api/demo/feedback/:id` khi cần xem chi tiết, ảnh/chẩn đoán. Không sao chép ảnh/signed URL ra nơi công khai. Kiểm mã phiên bản, TIER/GPU, vị trí và bước tái hiện; không lấy nội dung chat từ góp ý.
3. Phân loại: **lỗi chặn** nếu không vào/tiếp tục được, mất tiến độ hoặc ảnh hưởng quyền/tài sản; **lỗi nhỏ** nếu còn đường vòng an toàn; **ý kiến** nếu đề xuất cải tiến. Với lỗi chặn, ghi mã nội bộ và báo ngay người phụ trách demo; với lỗi nhỏ/ý kiến, gom trùng và đưa vào lượt xử lý tiếp theo.
4. Đánh dấu `reviewed` rồi `resolved` bằng thao tác quản trị hiện có; giữ audit. Đối chiếu nhóm lỗi tự động và khảo sát để tìm lỗi lặp. Không dùng trạng thái `resolved` để ngụ ý đã trả lời riêng người chơi.
5. Nếu cần thông báo chung hoặc tình trạng sửa, dùng **Tin mới** của SOCIAL/D11 qua quy trình biên tập hiện có. Không nối API mới, không trộn góp ý với chat/DM, không hứa phản hồi riêng khi chưa có kênh đó.

## Giới hạn tích hợp

Backend D2 không có idempotency cho feedback và không có trường riêng cho bước tái hiện; client ghép bước vào `description` tối đa 2.000 ký tự. Phản hồi Tin mới do SOCIAL/D11 chịu trách nhiệm; job này chỉ viết checklist. Public solo không khởi tạo feedback/transport. C2 và chủ dự án quyết định cổng mở demo sau kiểm tích hợp.
