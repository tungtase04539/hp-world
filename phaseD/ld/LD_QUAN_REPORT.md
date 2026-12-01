# LD-QUAN — Quán của người chơi và món ăn đất Cảng

## Đã làm

- App điện thoại **Quán** chạy online và solo. Người chơi tới vỉa hè cạnh chợ Sắt, đặt tên quán, chọn một trong tám món Hải Phòng, mua nguyên liệu, nấu qua ba thao tác nhẹ, phục vụ NPC hoặc người chơi khác. Món mua hay cất từ quán vào túi và ăn được.
- Xe đẩy, mái che, bát, ghế nhựa, khách NPC chờ món và biển tên tự dựng bằng Three.js; biển dùng chữ do người chơi nhập đã lọc, không dùng ảnh hay nội dung từ game khác. Tám mô tả văn hoá do dự án tự viết.
- Vị trí do server lấy từ STATE vừa chấp nhận, không tin tọa độ client. Dải chợ Sắt kiểm khoảng cách tới mép lòng đường 3,2–5,5 m (chừa ít nhất 1,5 m sau đồ quán), khoảng cách giữa các quán 5 m và không quá hai quán khác trong bán kính 15 m; mỗi tài khoản chỉ có một quán mở. Không có lô cố định.
- Migration `151_player_quan.sql` chạy qua runner D14 (số 150 dành cho Nhà), bảng trong schema `game`, RLS server only. `GET /v1/quan` trả trạng thái; `POST /v1/quan/command` nhận ý định. Giá/lượng/tồn kho/trần ngày kiểm phía server. Giao dịch D1 dùng `wallet_ledger` cùng transaction với tồn kho/túi/receipt. Khóa account theo ID ổn định, receipt có requestId, intent và phiên bản catalog để phát lại an toàn.
- Trần tiền **vào ví từ quán** 30.000/ngày Việt Nam, tương đương khoảng 6% thu nhập nghề/ngày của mô phỏng nhịp Vừa D1. NPC giãn tối thiểu 30 giây và trả biên lợi nhuận `giá − chi phí món`; nguyên liệu còn có khoản mua ở chợ 500/phần. Người chơi mua trả giá cố định trên server; tiền chuyển người mua sang chủ quán trong cùng giao dịch, không có tiền thật.
- Solo lưu quán, nguyên liệu, món và tiền quán cục bộ tại `hp3d.quan.solo.v1`; phần mua của người chơi khác ẩn khi solo. Bộ 3D đồng bộ mỗi 20 giây qua HTTP ngoài tick.

## Kiểm thử

- `node --check` cho các tệp JS mới và điểm nối: đạt.
- `node --test server/test/quan.test.js`: đạt, gồm tên bị lọc, vị trí cấm, mua/nấu/bán, túi/ăn, receipt phát lại, sổ cái và trần ngày.
- `tests/net`: 420/421 ở lượt chạy chung; test thời gian `roadprobe` vượt ngưỡng khi máy nhiều suite, chạy lại riêng 12/12 đạt.
- `tests/pages` + wave7: 79 đạt, 1 bỏ qua (lượt đầu thiếu `esbuild` của tools/qa; đã cài và chạy lại).
- Kế hoạch Pages từ commit LD-QUAN (`planBuild({commit:'HEAD'})`): 0 lỗi, `css/quan.css`, `js/phone/quan.js` và `js/shared/quan.js` đều có trong gói; không phát hành.
- `npm test` máy chủ lượt 1: 727 đạt, 3 bỏ qua, 2 trượt. SO-9 là lỗi script vận hành đã biết; `core_session` trượt do chờ trạng thái `limbo` trong lượt máy đông, chạy riêng `node --test test/core_session.test.js` đạt 7/7. Lượt 2: 725 đạt, 3 bỏ qua, 3 trượt (SO-9, C1b resume, `gw_busy_mount`). Chạy riêng ngay sau đó: C1b 1/1 và `gw_busy_mount` 3/3 đạt. Suite nguyên khối chưa chỉ còn SO-9 khi máy chia tải với các tác vụ QA khác; không có lỗi nào ở `quan.test.js`.
- Trình duyệt dưới `gpulock`: hai client online mở quán, mua nguyên liệu, nấu, khách mua và ăn; solo mở quán, nấu, cất món, tải lại vẫn còn dữ liệu. App thật trong thế giới đã mở quán và hoàn thành minigame bánh đa cua. Không lỗi JS trong các luồng này; **diag lite và full đều đạt 0 lỗi JS**, bất biến game đạt. [Tờ xem nhanh](quan_review/XEM_NHANH.md) có ảnh giao diện và xe đẩy trong game.

## Giới hạn

- Bộ trình duyệt hai client dùng route HTTP và service quán thật với PGlite qua fixture local (JWT/session được giả lập), chưa thay cho kiểm join/Auth/WS trên Supabase thật. Migration được kiểm bằng runner PGlite; áp vào Supabase thật thuộc lượt triển khai tích hợp sau.
- Để chạy diag từ worktree, đã lấy tạm GLB nhân vật/công trình và ảnh horizon từ nhánh `assets-storage`; các asset lớn này không thuộc commit. Bản chụp QA vẫn dùng fallback cho lớp horizon phụ bị thiếu trong checkout này.
- Game hiện không có chỉ số thể lực dùng chung cho món ăn; hành động ăn trừ một món trong túi, không tự sinh hiệu ứng thể lực giả.
- `phaseD/PHONE_API.md` và `phaseD/ld/LITTLE_DANANG_FACTS.md` không có trong worktree này; app bám trực tiếp registry D15 và nội dung món tự viết.

Không push hoặc phát hành. Không dùng khoá/ảnh nguồn ngoài.

## Sửa sau soát F-LD-QUAN

- Đổi migration Quán từ 150 sang 151 để cùng tồn tại với migration Nhà 150. Test runner đọc cả hai số phiên bản.
- Quán mở có lease 60 giây, chỉ được gia hạn bởi phiên có vị trí server mới; quán hết lease không giữ mật độ và không bán được. Khi chủ quay lại, trạng thái tự đóng quán nhưng giữ nguyên liệu, món đã nấu. Test kiểm cả gia hạn, hết hạn và dữ liệu còn nguyên.
- Lượt gửi đầu và gửi lại dùng cùng hàm giải quyết pending. Lỗi nghiệp vụ dứt khoát giải phóng pending; lỗi chưa rõ như mất mạng hay 503 giữ nguyên requestId. Test kiểm hai đường này.
- `requestId` có chữ hoa bị từ chối `bad_request` trước sổ cái. Test PGlite xác nhận.
- Vẫn chỉ có dải vỉa hè đã kiểm cạnh chợ Sắt. Chưa mở rộng vùng vì các đoạn mới cần xác nhận lối đi và mép đường trong thế giới 3D; lease giải quyết việc quán bỏ hoang giữ chỗ vĩnh viễn.
- Kiểm lại không cần GPU: `node --check` các JS đã sửa đạt; test Quán 3/3; test pending 2/2; Pages + wave7 79 đạt, 1 bỏ qua; net 421/422 lượt chung, riêng `roadprobe` đo thời gian đạt 12/12 khi chạy lại trên máy đang chia tải.
- `npm test` máy chủ sau soát: 730 đạt, 3 bỏ qua, 1 trượt ở SO-9 (`bao-ve-bi-mat.ps1` thiếu móc giữ cửa sổ khi mở trực tiếp); cả 3 test Quán trong suite đều đạt. SO-9 không thuộc gói Quán và đã có trong báo cáo gốc.
