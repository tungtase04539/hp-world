# NX316a — Chặn mẫu số không hợp lệ trước khi chạm Track

BASE bất biến của hộp: `134c5f737c3701e2cfba56fd866f409baf3be1c5`.
Nhánh được giao trong hộp: `main`. Bằng chứng: `/work/evidence/NX316a/`.

## Vấn đề và cách sửa

BASE cho phép thời gian vô hạn, y/yaw/spd không hữu hạn hoặc không phải số
đi vào vòng đệm và nhánh ghi đè. `push(Infinity,1,0,1,0,0,0)` sau mẫu ở
100 trả 0, làm `_ts` và `lastT` thành Infinity; mẫu 200 sau đó bị coi là cũ.

Đầu `Track.push` kiểm `Number.isFinite` riêng cho t,x,y,z,yaw,spd trước mọi
nhánh thay đổi trạng thái. Không ép kiểu, không đổi đóng gói st hay quy tắc
đối với mẫu hợp lệ. Chỉ sửa phần kiểm tra đầu vào và chú thích mã trả về.

## NX316a (2026-11-17)

Mẫu nội suy từ xa phải có sáu số nguyên thủy hữu hạn t,x,y,z,yaw,spd.
Kiểm tra phải đứng trước cả so sánh timestamp, ghi đè, tính độ lệch hiển thị
và bộ đếm mẫu cũ; `t === t` chỉ loại NaN, vẫn nhận Infinity và giá trị khác
kiểu số. Đối chứng phải chụp toàn bộ vòng đệm và metadata, rồi so quỹ đạo
phục hồi với track chỉ nhận mẫu hợp lệ ở cùng thời điểm lấy mẫu.

## Kết quả kiểm (xem lại bởi người soát, 17/11)

- Trên BASE `js/net/interp.js`: 7 ca đỏ (ca chính thời gian Infinity + 6 ca đối chứng
  ghi đè y/yaw/spd = ±Infinity).
- Sau sửa: `server/test/nx316a_track_inputs.test.js` 45/45 xanh ở chế độ thường và với
  `register.mjs`, 0 bỏ qua; `tests/net/interp.test.mjs` 12/12 xanh.
- Kiểm ngẫu nhiên: seed=829038630, 1200 quỹ đạo, 62400 mẫu bị từ chối, 116400 so sánh,
  maxCoordinateError=0.
- TEST_SELECT, kiểm thương hiệu/i18n/cú pháp: để noibo CI chạy sau gộp.
- WRITE_SET: chỉ 3 tệp (`js/net/interp.js`, test mới, báo cáo này).

STATUS: GO
