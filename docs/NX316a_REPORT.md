# NX316a — Chặn mẫu số không hợp lệ trước khi chạm Track

BASE bất biến của hộp: `58a73c534306037c3dc3f6c5367e758dd08beed5`.
Nhánh được giao trong hộp: `main`. Bằng chứng: `/work/evidence/NX316a/`.

Báo cáo đang được hoàn thiện sau khi chạy kiểm tra ngoại tuyến có giới hạn.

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

STATUS: NO-GO: Đang hoàn tất kiểm tra và bằng chứng.
