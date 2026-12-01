# G13FIX1 — Độ phủ thoại theo giờ và tên hiển thị
SHA gốc `d3c5d36784496212f403b83d2b726b9516199765`, nhánh `fix/G13FIX1`. SHA bàn giao ở `jobs-out/G13FIX1/HEAD`.
Đối chiếu 80/80 lịch GDD. Có 70/70 người đủ ít nhất ba buổi thoại trong ca và 10/10 đủ cả hai buổi làm cùng một lời chào ở nhà. Ba lịch linh hoạt dùng giờ cá nhân trong hồ sơ.
Người chơi đọc Chị Yến / Yến. Đúng chính tả 80/80 tên, gồm 13/13 tên ở dòng 167 báo cáo G13a2. Cả 3.700/3.700 phụ đề EN đều khác VI và có tối đa 15% chữ mang dấu Việt.
Đạt 13/13 ca âm. Trên cùng bản sao thiếu câu trưa của Cô Mận, cổng cũ đạt 8/8, cổng mới báo đúng `n41_co_man` thiếu `trua`.
Hai tệp hồi quy đạt cả hai chế độ, kể cả lượt thêm với `HPW_V2_NPC_ALL=1`. Chỉ mục khớp 80/80. Giờ làm và 3.700 ID câu thu giọng khớp SHA gốc.
Selector chọn 78 tệp, chạy 77 và cách ly một tệp trên Mac. Có 1.063 ca đạt, 18 bỏ qua và 11 lỗi tái hiện trên SHA gốc. Lượt đối chứng nguyên tệp Pages chạm trần 225 giây, ca lỗi chạy riêng cho cùng kết quả.
Giới hạn trong game nằm ở G12. Mốc 06h và 13h khiến 11 hồ sơ còn hai buổi trong ca. Luồng chào thiếu `place` để chọn 10 câu ở nhà. `V2_DEFAULT=false`.
Bảng cho người viết ở `docs/v2/G13_NPC_HOURS.md`. Chứng cứ trong `jobs-out/G13FIX1/` gồm `npc-hours.tsv`, `negative-cases.tsv`, `runs.tsv`, TAP, `selector.json`, `base-comparison.tsv` và `client-check.json`.
STATUS: GO
