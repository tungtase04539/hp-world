# D5 — Phố Cảng

Tên hiển thị: **Phố Cảng**; EN: **Pho Cang — Port Town**. ID, tên repo, kho localStorage và giao thức giữ nguyên. Logo chữ là tiêu đề tự dàn chữ với hai nét bến nước trong `css/demo.css`; biểu tượng hoa thủ tục hiện có không chứa chữ nên giữ nguyên.

**Chủ dự án nên tra cứu nhãn hiệu “Phố Cảng” tại Cục SHTT trước khi thương mại hoá.** Chưa thực hiện tra cứu và không cam kết tên có thể đăng ký.

## Pháp lý và dữ liệu

`terms.html`, `privacy.html`, `download.html` dùng nội dung chung `js/demo_content.js`, chọn VI/EN bằng nút hoặc `?lang=en`. Đây là **bản nháp — chủ dự án cần duyệt; nên hỏi luật sư trước khi phát hành công khai**. Tham khảo chính thức:

- NĐ 13/2023/NĐ-CP: https://chinhphu.vn/default.aspx?docid=207759&pageid=27160
- Luật 91/2025/QH15, hiệu lực 01/01/2026: https://vanban.chinhphu.vn/?classid=1&docid=214590&pageid=27160&typegroup=

Đăng ký mới từ giao diện yêu cầu mở, cuộn đọc cả hai văn bản, tích xác nhận đã đọc và đồng ý xử lý cần thiết. Checkbox số liệu chi tiết riêng, mặc định tắt. Bản ghi `{version, acceptedAt, locale, necessary, analytics}` lưu **trên máy** tại `hp3d.demoConsent.v1` và gửi kèm yêu cầu guest; API nền hiện chưa lưu bằng chứng này vào CSDL. Không gửi/lưu năm sinh: chỉ suy nhóm tuổi theo giao thức cũ. Vì chỉ biết năm sinh, tính tuổi nhỏ nhất có thể trong năm để không cấp nhầm quyền 18+ hay cho dưới 16 vào. Cài đặt demo cho xem lại văn bản và rút đồng ý số liệu chi tiết. Bộ thu lộ trình/ghi phiên chưa được triển khai: không có cờ nào tự bật bộ thu hay production.

## Tích hợp cần hoàn tất trước mở demo

- Chủ dự án điền tên đơn vị kiểm soát/xử lý, liên hệ trực tiếp, thời hạn xoá bản sao lưu, văn bản hướng dẫn hiện hành và đánh giá chuyển dữ liệu ra nước ngoài.
- `COMMUNITY` để `null` vì chưa có link Zalo/Discord được xác thực trong repo/quyết định. UI nói rõ chưa công bố, không dẫn tới nhóm đoán. Góp ý tạo JSON do người chơi tự xem/gửi qua kênh mời hiện có; không tự gửi tin hay thu vị trí/chat/mic. Tính năng góp ý kèm ảnh/vị trí/lỗi tự động là phần tích hợp tiếp theo, chưa có trong D5.
- Pha tài khoản cần chặn 16+ và lưu bằng chứng đồng ý ở máy chủ; client gate không thay thế kiểm tra máy chủ. API nền còn dùng ma trận tuổi cũ cho tương thích; D5 không đổi luật xã hội cho tài khoản cũ.
- Pha kiểm duyệt cần bỏ lưu chat ngoài bằng chứng báo cáo. Máy chủ hiện lưu chat 14 ngày, trang privacy công khai điểm khác này; không tuyên bố đã tuân thủ quyết định mới. Mic Cloudflare Realtime/ẩn IP và cơ chế đồng ý ghi bằng chứng phải được kiểm tra ở pha mic, D5 không bật mic.
- Danh hiệu `pho_cang_pioneer`: dữ liệu bất biến `DEMO_REWARD`, tên VI/EN, vĩnh viễn; pha kinh tế xác nhận đủ điều kiện và cấp đúng một lần theo tài khoản. Việc đọc giới thiệu hoặc sửa localStorage không phải bằng chứng để cấp thưởng.

## Kiểm tra

`node tools/check_i18n.mjs` / `node --test tests/d5_brand.test.mjs`: đối chiếu khoá, rỗng, Unicode hỏng, biến nội suy, khoá literal giao diện; gồm từ điển nền/đợt 1/2/3 và nội dung D5. Không khẳng định bộ dò tự động đánh giá được chất lượng mọi bản dịch hay phát hiện mọi từ tiếng Việt mất dấu ASCII.

GPU chỉ chạy `node tools/qa/gpulock.mjs run -- bash tools/qa/d5_verify.sh`: HTTP 9655, tự tắt server khi kết thúc, Chrome đóng trong finally; có kiểm browser D5 và diag full/lite, không đo cổng hiệu năng toàn game.

Kết quả 24/10/2026: D5 + Pages + wave7 **76 đạt, 1 bỏ qua, 0 lỗi**; share/install **8/8**. Máy chủ `npm test`: **636 đạt, 1 bỏ qua, chỉ SO-9 lỗi được phép** (638 bài). Browser D5 gồm tải JSON góp ý, song ngữ, cài đặt, đọc/tích đồng ý, từ chối tuổi, trang privacy/tải: **0 lỗi JS**; diag **full + lite đều 0 lỗi JS**. Đã tự soi và sửa một vòng, không mở cờ production, không phát hành; HTTP 9655 và Chrome QA đã tắt.
