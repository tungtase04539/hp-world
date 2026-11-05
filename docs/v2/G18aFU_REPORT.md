# G18aFU — 2026-11-05

Theo yêu cầu follow-up trên nền noibo `eef4ef72`; snapshot trong hộp có commit nền `59af2c3`.

Đã rà cả sáu xuất thân trong `content/v2/origin/origins.json`: bốn dòng `startPlace.en` còn sao chép tiếng Việt được bổ sung chú giải opera house/flower pavilion, riverside/market và port, giữ nguyên tên địa danh. Hai dòng đã có chú giải và sáu hook tiếng Anh không cần sửa.

Hai test hợp đồng riêng trong `tests/v2/g18_gates.test.mjs` kiểm:

- Sổ: payload xác nhận chỉ có accountId/entryId; tám namespace trang được chuẩn hoá thành category trước khi `advance`. Thiếu/sai category, trang khác, tiền tố gần giống và seen-only không hoàn thành bước.
- Nghề: cả tám ánh xạ `LEGACY_MAPS.jobs`, kể cả taxi giữ nguyên ID, tạo fact dùng ID v2 và rank tin cậy từ `rankOf`. ID cũ đi thẳng, rank thiếu/thấp/tra sai namespace và ID không có ánh xạ bị từ chối.

Chỉ thay đổi content/tests/docs v2. Test gọi luật dùng chung và quest3 hiện có; chưa kiểm adapter G18c tương lai. Bằng chứng và kết quả kiểm thử: `/work/evidence/g18afu/`.

Kết quả kiểm thử:

- `node --test --test-reporter=tap tests/v2/g18_*.test.mjs`: **23/23 đạt**, gồm hai test hợp đồng mới và hai GUARD legacy.
- `node --test --test-reporter=tap tests/v2/*.test.mjs`: **106 đạt / 1 lỗi / 0 skip**. Lỗi duy nhất là `EISDIR` tại `tests/v2/contracts.test.mjs:37`: bộ quét purity đọc thư mục `js/shared/v2/story/` như tệp, đúng lỗi nền đã ghi trong báo cáo G18a và KNOWLEDGE. Bộ G18 vẫn kiểm purity/frozen riêng cho các module story; không sửa bộ quét trong follow-up này.
- Audit JSON: sáu xuất thân đều có startPlace/hook tiếng Anh khác bản tiếng Việt; chỉ bốn trường `startPlace.en` thay đổi, giữ nguyên toàn bộ trường khác và nguyên văn tên địa danh của bốn dòng đó.
- `git diff --check`: đạt. Nhật ký TAP, SHA nền và audit từng xuất thân nằm trong thư mục bằng chứng nêu trên.
