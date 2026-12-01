# NPC4 — bàn giao pilot tài sản

Sáu mẫu P1–P6 theo đặc tả đã duyệt. Chỉ tạo tài sản và bản xem trước; chưa nối
vào game, chưa push hoặc phát hành. Kết quả máy đọc được ở `PILOT_REPORT.json`.

## Tệp bên ngoài Git

Gốc: `C:/Users/Admin/hp-world-work/npc4/`.

- `pilot_contact.jpg`: render 3D, mỗi mẫu front/side/back/3⁄4, cận mặt và hai
  retexture với hình đầu B.
- `concept_contact.jpg`: riêng 24 ảnh đầu vào, không giả làm ảnh mô hình.
- `motion_contact.jpg`, `video/P1_dong_tac.mp4` … `P6_dong_tac.mp4`.
- `web/near`, `web/lod`: 72 GLB = 6 gốc × 3 diện mạo × 2 đầu × 2 LOD.
- `gear/`, `gear_manifest.json`: 12 bộ đồ rời thủ tục, có tên socket đề xuất.
- `receipts/`, `out/`, `spend.jsonl`: task ID, biên nhận và mọi output API.
- `archive_audit.json`, `validation.json`, `motion_audit.json`: dữ liệu kiểm tra.

## Kiểm tra và cách đọc

46 task Meshy thành công, **482 credit**; 24 ảnh Sunburst medium 1024×1536,
**$0,27308**. Không mua thêm gói. SHA-256 của 315 output API đã được kiểm lại.
Prompt được lưu tại `tools/npc4/concept_prompts.jsonl`; ảnh dùng CLI/API mà chủ
dự án chỉ định, key chỉ đọc từ tệp.

72 GLB qua Khronos validator, 0 lỗi/0 cảnh báo. Mỗi GLB có bộ 24 tên xương
thống nhất, skin và clip nghề. Hai đầu khác dữ liệu vị trí hình học. Kiểm UV
theo corner trước khi gắn material Retexture vào rig. PNG được đóng gói lại với
so sánh pixel giải mã bằng nhau. Near giữ màu 1K, normal/ORM 512; LOD là 512/256.

| Mẫu | Clip nghề | Động tác bổ sung trong MP4 |
|---|---|---|
| P1 bán bánh đa cua | Serve, prime riêng | đi bộ |
| P2 shipper | Deliver, prime riêng | ngồi chờ trên xe thủ tục |
| P3 công nhân cảng | Carry, catalog 611 | chào |
| P4 dưỡng sinh | Exercise, prime riêng | Elderly Shaky Walk, 626 |
| P5 học sinh | StudentWalk, prime riêng; nhóm 3 | chào |
| P6 nhạc công | Guitar, prime riêng; ngồi đàn | chào |

Các frame nguồn của clip được xem cùng probe giữa clip. Đã sửa socket cổ tay,
vỏ mũ chạm tóc, cỡ kiện theo khoảng cách tay, khung dang tay và vị trí đàn/ghế.
Clip Exercise được khóa chân và bake bằng giải hai khớp theo joint head, không
dùng bone tail tự suy. Đoạn cuối gập gối sâu do API tạo bị loại: bản dẫn xuất dùng
nửa đầu nhẹ rồi đảo nhịp về tư thế đầu. Camera ảnh tĩnh đo ở rest pose để clip
ngồi mặc định của P6 không làm lệch cận mặt. Biên độ ngang lớn nhất tại các marker chân của clip đứng:
P1 4,44 cm; P2 3,36 cm; P4 dưới 0,001 cm; P6 1,59 cm. Đây là phép sàng lọc
48 mẫu, **không phải chứng nhận độ trượt trong pha trụ chân**.

Render cuối dùng Cycles CPU, 16 sample + denoise, 8 thread, 360×540, 12 fps.
Không mở Chrome/server cho pilot. Không dùng kết quả này để suy perf GPU game.

## Những việc chưa được chứng nhận

- Chưa có thử nhận nghề 2 giây với 5 người hoặc confusion matrix. 72 preset
  được ghi rõ là ứng viên; không tự nhận 72 danh tính đã được người duyệt.
- Cận mặt mềm hơn concept, nhất là P1; rig 24 xương không có ngón độc lập nên
  nắm vá/kiện/dây đàn còn cần sửa nếu dùng camera sát. Tay áo rộng P4 còn thấy
  kéo vải khi mở tay. Tóc bạc của một biến thể học sinh cần duyệt cảm quan tuổi.
- Đạo cụ video là mẫu thủ tục được đặt theo joint/khung hình. Bộ gear nguồn có
  bố cục tách rời và metadata socket; cần lắp, gộp material/atlas và kiểm tiếp xúc
  trước khi dùng trong game. Ngân sách GLB hiện đo thân; không nhận đã đo đủ
  draw call/material/LOD của một NPC trang bị hoàn chỉnh trong runtime.
- Dung lượng một số GLB có đầy đủ clip còn quanh hoặc nhỉnh hơn mục tiêu 3 MiB;
  xem số byte thật trong báo cáo. Không đổi sang texture nén mất mát để che số.
- Chưa chạy lịch/neo/anti-clone, nhận nhiệm vụ server, A/B TIER hoặc thử 10 phút
  trong game; các mục này nằm sau bước tích hợp được tách riêng theo yêu cầu.

Hướng dẫn tiếp tục và lệnh tái tạo: `tools/npc4/README.md`.
