# Chữ ký và danh hiệu trong ảnh UI3

Các tệp `assets/ui3/photo-labels-{day,night}-{vi,en}.webp` là chữ gốc của dự án,
được dựng bằng HTML thật trong Chrome, dùng Be Vietnam Pro tự lưu trữ (OFL).
Không dùng ảnh AI, ảnh tham khảo, ảnh trò chơi khác hay logo mới.

Chạy `node tools/gen_photo_labels.mjs` sau `npm ci --prefix server` và
`npm ci --prefix tools/qa`. Công cụ chỉ dựng chữ tĩnh, tắt GPU; cổng15190.
Mỗi ảnh1024×1536 có32hàng48px: tên Phố Cảng, Người giữ đèn,30danh hiệu từ
`content/dot3q/collections.json`. Canvas xuất ảnh chỉ ghép các pixel này;
không gọi `fillText`/`strokeText` để tránh lỗi dấu.

Nguồn, kích thước và SHA256 từng ảnh/đầu vào ở
`assets/ui3/photo-labels.json`. Hash đầu vào văn bản chuẩn hoá CRLF→LF để
checkout Windows/Linux trùng nhau. Các ảnh WebP lossless tổng121.680byte.
Giấy phép font: `assets/fonts/LICENSES/be-vietnam-pro-OFL.txt`.
