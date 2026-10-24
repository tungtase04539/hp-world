# D4 — Nội dung hai tuần và kiểm chứng

Nhánh `d-content`, không push/phát hành. Nội dung tự sáng tác, reviewed; các địa danh giữ tên. Bối cảnh phường là nhãn truyện, không thay cho dữ liệu ranh giới hành chính hiện hành.

## Nội dung và cách chơi

- Chương 1–6: 18 cảnh. Chương 4 Hàng Kênh/cúc áo và chỉ vàng; chương 5 Tam Bạc/cốc mẻ dùng cắm bút; chương 6 Cầu Đất/dây buộc thiệp. Kỷ vật ở bàn tin; các bản sao đi qua bảng công cộng để người ghé qua cùng đọc.
- 18 truyện phụ, trong đó 12 truyện D4 có 12 nhãn phường riêng; 30 mẫu ngày với nhánh đi xem hoặc hỏi/đọc lời nhắn; 8 nhiệm vụ tuần.
- Sự kiện **Cửa sổ mùa thu**: 25/10 00:00 đến trước 08/11 00:00 giờ Việt Nam; 6 ô cửa theo mạch truyện đều làm được từ ngày đầu, mốc 1/3/6 cấp viền lá/khung cửa sổ/danh hiệu Người giữ đèn. Không cần đăng nhập đủ 14 ngày.
- Điểm danh vòng 7 ngày theo lịch Việt Nam: chào ở bàn tin ga, quà 1.000–2.250 đồng ở 6 ngày đầu, ngày 7 khung lề cuốn sổ; không mất quà khi bỏ ngày. 30 thành tựu gắn với câu chuyện đã hoàn thành, mỗi thành tựu có danh hiệu riêng.
- Mỹ phẩm dùng ở chế độ chụp ảnh trong menu nhiệm vụ: chọn khung/danh hiệu đã nhận, xoay/góc cao/khoảng cách 2–12 m, bộ lọc nhẹ, PNG ký **Phố Cảng**. Chế độ này ẩn HUD và không cung cấp bằng chứng photo cho authority; nhiệm vụ quan sát vẫn có đọc bảng dự phòng.

Truyện/việc đều mở trên cùng màn tương tác; sổ nhiệm vụ dẫn vào đúng mục để tiếp tục. Ngoài ca có lời ghi sẵn tại bàn tin. Wait có trần 120 giây thật hoặc đọc lời nhắn để đi ngay. Không đổi giờ chung của online.

## Bằng chứng hiện có

Artifact ngoài git: `C:/Users/Admin/hp-world-work/phaseD/D4_shots/`.

- Lint: 142 nhiệm vụ, 18 hội thoại, 14 bước nhập môn, 11 NPC, 14 dấu.
- 16 bài nội dung/contract/UI kit, 7 bài UI/mạng; 27 bài runtime/world/engine, gồm đủ 18 cảnh solo và authority, lưu/khôi phục, chống lặp và claim. Bài D4 authority kiểm ranh giới sự kiện, entitlement một lần, giả thưởng bị từ chối và trần wait tại 119.999 ms / 120.000 ms.
- `photo-fixture.json`: trình duyệt thật với renderer nhỏ, SwiftShader CPU; không thay thế chơi toàn thế giới. 0 lỗi JS, bán kính 12 m, HUD ẩn/khôi phục, mobile 375 px không tràn và nút ≥44 px, VI/EN. `photo-fixture-signed.png` là PNG thật đã tải, có chữ ký và danh hiệu; đã xem ảnh.
- Build Pages cục bộ đạt trước overlay JSON và nguồn QA. Không triển khai. Site QA giữ status reviewed; server staging là authority cục bộ.

## Đo trình duyệt

Runner `tools/qa/content4_browser.mjs`: đi/chạy bằng input và collider thật; chọn thoại/thưởng bằng UI; đọc chữ mới ở 180 từ/phút + 2 giây/quyết định. Không teleport, ghi completion, tua giờ online hoặc chèn chờ cho đủ số phút. Được dùng nút đọc lời nhắn của wait. Hai mode giữ hai khóa GPU độc lập. Tổng cảnh gồm đường tới bàn tin trước nhận; thời gian sau nhận được ghi riêng khi tổng hợp.

Các lần khởi động lỗi được giữ riêng: attempt1 thiếu overlay JSON; attempt2 solo tính cả option ẩn trong select nên bị loại, online bị hộp góp ý chặn trước nhận. Không lấy các lần này làm phép đo hợp lệ. Runner sau sửa bỏ option ẩn và đóng hộp góp ý qua nút UI.

Lượt đầu hợp lệ của cảnh 1.1 v2: solo 184,039 giây, online 185,317 giây; dưới 5 phút. Bản v3 bổ sung việc mang trang giấy sang bác Nghiêm đối chiếu dấu gấp rồi về ga. Các cảnh đầu ngắn khác cũng thêm việc mang/đối chiếu bản sao, giữ mục tiêu tìm kiếm và thoại v2. Lượt baseline đang chạy để kiểm cả đường đi; bản v3 cần đo lại trước nhận thời lượng.

**Trạng thái: đang kiểm chứng trình duyệt; chưa nhận đạt cổng 5–10 phút.** Bảng kết quả cuối phải lấy từ journey JSON, không từ trường pacing trong nội dung.
