### 25/10/2026 — LD-FEEDBACK: góp ý demo có bản nháp RAM và kết quả chưa rõ

- `js/demo_feedback.js`: form lỗi/ý tưởng/khác có bước tái hiện; bản nháp RAM giữ qua đóng/mở, không tự gửi khi offline. Ảnh render lỗi thì giữ nội dung và yêu cầu người chơi thử lại hoặc bỏ chọn ảnh rõ ràng. Lọc mã chẩn đoán tự đính kèm khỏi chat/mic/thông tin khóa.
- D2 `/v1/demo/feedback` không có idempotency key: chặn doubleclick, nhưng sau timeout/500 không xác định được server đã lưu hay chưa. Chỉ người chơi chủ động bấm nút “Gửi lại (có thể trùng)”; không tuyên bố exactly-once. 400/401/429 là phản hồi có phân loại.
- Không tạo Storage/API/bảng mới, không signed URL phía client; ảnh D2 vẫn JPEG inline trong API private hiện có. Metrics opt-in/revoke và khảo sát giữ hợp đồng D2; link cộng đồng chỉ từ config HTTPS. Checklist admin và Tin mới D11 ở `docs/ld/FEEDBACK.md`.
- Người gộp chép mảnh này vào `KNOWLEDGE.md` §10 trong commit tích hợp, giữ nhật ký các gói khác; job không sửa chung `KNOWLEDGE.md` theo LD_PLAN.md.
