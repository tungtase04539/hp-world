# Nối B2 với B1/N3 (đề xuất, chưa bật)

Nguồn hợp đồng: [wardrobe.json](wardrobe.json). `id` là khóa ổn định `n2_<chủ_đề>`, không tái sử dụng ID số nhập vai trong `js/shared/roleplay.js`. Mỗi bộ có `variants.male/female.full/lite` và `asset_commit` ghim cùng một cây asset. B1 chọn giới tương ứng, giữ bộ điều khiển N1 và 10 clip riêng giới; không chuyển animation nam sang nữ. Khung dùng chung tên/thứ tự 24 xương nhưng vóc và dữ liệu chuyển động riêng từng giới.

N3 phải cung cấp độ hiếm, giá và trọng số trước khi nối kinh tế. Chưa tìm thấy đặc tả vòng quay phần thưởng N3 trong repo/gói tài liệu nhân vật tại thời điểm làm B2. `js/ui/wheel.js` hiện là bánh xe câu/cử chỉ, không phải bảng hiếm trang phục. Các trường `rarity`, `price`, `wheel_weight` giữ `null` có chủ ý. Không suy ra độ hiếm từ màu áo. Chỉ mỹ phẩm, không chỉ số, chỉ mua bằng tiền trong game.

Đề xuất B1 nạp GLB theo nhu cầu, dùng bộ nhớ đệm và giữ bộ cũ tới khi bộ mới đã parse/upload xong; mỗi bộ là N1 mặc sẵn chứ không phải áo rời. Chọn texture lite theo TIER, không theo cảm ứng. Full 39,5–48,4 MB và lite 10,7–13,0 MB/nhân vật; không preload cả 16 người. Trước khi phát hành sau này, thêm tên asset vào hệ phân mảnh GLB >25 MiB của bản dựng Pages, kiểm cả full/lite tại SHA đã đưa lên kho. Commit hiện chỉ có ở local, chưa có URL công khai cho người chơi.

`tools/asset_urls.mjs` hiện chỉ thu URL GLB phẳng trong ba tệp game, chưa đọc catalog hoặc đường dẫn `assets/n2/`. Khi nối B1, cần cho bộ thu URL đọc allowlist từ catalog và cho kiểm asset/bản dựng thấy đủ 32 đường dẫn, rồi đăng ký các full quá 25 MiB với `glbparts`. `check_assets.mjs` hiện chỉ xác minh game đang ghim; bài test B2 xác minh riêng toàn bộ đường dẫn nested tại `asset_commit`. Chưa đưa các URL local này vào bản phát hành.

Chưa nối UI tủ đồ, giao thức sở hữu/trang bị hoặc cờ production. Không đổi `ASSETS_SHA` game hiện tại. Việc nối UI/kinh tế phải dùng allowlist phía server và quyền sở hữu đã xác thực; catalog B2 không tự cấp đồ.

## Đề xuất đổi dáng — chưa làm

| Bộ | Khác biệt hình dáng so với concept cần xét riêng |
|---|---|
| Phượng Đỏ | Tà áo dài, lớp choàng, hoa cài tóc nữ |
| Hải Đăng | Cổ đứng và tà dài, tay nữ rộng |
| Long Vân | Áo choàng dài, vai và lớp váy xếp |
| Ánh Trăng Biển | Tay/choàng mỏng rủ và váy dài |
| Phố Cảng | Mũ trùm, độ rộng áo/quần và túi nổi |
| Công Sở | Ve blazer và cổ sơ mi đúng cấu trúc |
| Tết | Cổ đứng, tà áo dài |
| Trung Thu | Tay rộng, tà dài và phụ kiện đèn |

B2 giữ nguyên dáng áo khoác ngắn/quần N1 theo quyết định cách B. Hoạ tiết là màu/vật liệu trên vải; không có hình học thêu nổi, vải mô phỏng hay phụ kiện mới. Vùng khôi phục đầu/cổ có thể giữ lại mép cổ đỏ/xanh của áo N1. Không thay mặt để làm mất dấu nối này.
