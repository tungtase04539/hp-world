# G13FISH1 — Đối chiếu cá sông ngày 21-11-2026
BASE `d3c5d36784496212f403b83d2b726b9516199765` · commit hồ sơ và kiểm thử `1ac98c0db9f3acc8497c469bb3a209eafe280ba3`.
16/16 ID khớp bảng bắt cá sông và mỗi ID cộng một mục vào Sổ. 7/16 đạt theo loài gồm ca03, ca05, ca06, ca08, ca10, ca15 và ca16.
Cần định danh ca01, ca02, ca04, ca07, ca09, ca11, ca13 và ca14. Tên chính Việt–Anh của ca12 dẫn tới hai loài.
ca11 có thể là cá trèo đồi (*Channa asiatica*, VU, thủy sản Nhóm I dòng 36), ca14 có thể là *Pseudohemiculter dispar* (VU), ca02 có thể là rô phi đen thuộc danh mục ngoại lai xâm hại.
Người chơi tiếp tục dùng V1 (`V2_DEFAULT=false`), câu biển vẫn đóng. G13d cần chốt loài, sửa tên và mô tả VI/EN, sinh lại bảng và kiểm đủ 16 mục trước khi mở câu.
Hồ sơ `docs/v2/G13_FISH_SOURCES.md` đối chiếu 130 hồ sơ cá VAST 2024-1 và các phụ lục hiện hành. Đã dẫn trang điện tử và mã hồ sơ, chưa kiểm số trang bản in.
Bốn tệp bắt buộc đạt 60/60 qua tám lượt, tối đa 314 ms. G16a thuần dùng Three.js của repo qua liên kết tạm. Selector chạy 77/78 tệp (macOS cách ly 1), đạt 990, lỗi 21, bỏ qua 10.
Bằng chứng tại `jobs-out/G13FISH1/` gồm `sources.json` và `regression.json`. Cả 9 tệp cũng lỗi trên BASE (20 ca trùng tên, bộ giám sát dừng build_pages sau khoảng 221 giây ở cả hai bản). Lượt selector đầu dừng NX87 sau 249 giây.
STATUS: NO-GO: 8 ID còn mơ hồ và ca12 còn xung đột tên VI/EN.
