# STORY V2 — đặc tả dựng trước triển khai

Nguồn chốt: TRUYEN_V2.md + V2_NOTES.md + AUDIT.md. OWNER_FEEDBACK.md chưa tồn tại khi lập đặc tả.
Giữ 18 ID story.N.M, mốc story.N.3; rewards={} mọi cảnh (tổng chương 0 tiền/XP/vật phẩm). Quà khởi nghiệp theo claim C1 cũ, không cấp hai lần. Giữ móc thiên phú hiện có, không đổi ánh xạ.
Dùng reducer/dialogue/ride/bench/breakfast/LIFE1 hiện hữu. Thêm điều kiện localFlag và ACK trong graph hội thoại; server chỉ xác nhận vị trí, không giả chứng thực ảnh. Save choices chứa flags; gom từ progress trước vào cảnh tiếp. Cặp cờ loại trừ; thiếu cờ chọn biến thể đầu.
NPC: Linh=linh_sang, Phúc=phuc_anh, Thảo=thao_hoa, Trực=truc_so, Thắng=sau_bien3. Mẹ Linh/Chú Thắng cuối truyện chỉ liên hệ tin nhắn. Preset người dân: kiểm runtime npc4 trước khi chọn; không dùng asset pilot chưa tích hợp.
Neo cảnh ưu tiên lịch, 24 giờ; điểm công cộng: tea(17.60,68.57), quanhoa(-22,134), shuttle(-9,102), port(823,-920), lechan(-208,190), phượng(-12,105). Talk4m; photo12m. Xe75s, dùng authority có sẵn. Ảnh tự dựng SVG từ hình học, không ảnh báo/ảnh thật.

| Quest | NPC | Landmark/seat | Bước + tham số | Cờ đặt/gọi lại | i18n |
|---|---|---|---|---|---|
| story.1.1 | linh_sang | opera-tea | camera:45, move:8, run:2; talk | tin_linh/nghi_linh → 6.3 | story.v2.1.1.* VI/EN |
| story.1.2 | linh_sang | opera-tea | seat:sat; food selection; spice; food:eaten; phone:open:messages; talk | food_* + an_cay/it_cay → 6.3; doan_* → 4.3 | story.v2.1.2.* VI/EN |
| story.1.3 | linh_sang | opera-tea | photo:saved; talk; map:destination quanhoa | experience button hp3d:phone-open | story.v2.1.3.* VI/EN |
| story.2.1 | thao_hoa | quanhoa | goto; talk; show photo | hua_mua_hoa/chi_hoi → 2.3,6.1 | story.v2.2.1.* VI/EN |
| story.2.2 | thao_hoa | quanhoa | talk (Linh arrives) | ephemeral choice | story.v2.2.2.* VI/EN |
| story.2.3 | thao_hoa | quanhoa | talk; goto shuttle-opera | read hua_mua_hoa/chi_hoi | story.v2.2.3.* VI/EN |
| story.3.1 | truc_so | shuttle-opera | talk | do_phuc/day_phuc → 3.2,5.2 | story.v2.3.1.* VI/EN |
| story.3.2 | truc_so | shuttle-opera | shuttle round max50s/3 drops; talk | cau_nhieu/cau_it from hits>=5 | story.v2.3.2.* VI/EN |
| story.3.3 | truc_so | shuttle-opera | talk; show photo; board V2_3 | receipt .3; ride authorized | story.v2.3.3.* VI/EN |
| story.4.1 | sau_bien3 | port | V2_3 75s; ride dialogue | no choice | story.v2.4.1.* VI/EN |
| story.4.2 | sau_bien3 | port | goto public gate; talk | ephemeral choice | story.v2.4.2.* VI/EN |
| story.4.3 | sau_bien3 | port | show photo; talk; messages; board V2_4 | read doan_*; ke_ngay/de_anh → 6.3 | story.v2.4.3.* VI/EN |
| story.5.1 | phuc_anh | lechan | V2_4 75s; ride dialogue | no choice | story.v2.5.1.* VI/EN |
| story.5.2 | phuc_anh | lechan | goto public square; talk | read do_phuc/day_phuc; thuong_phuc/treu_phuc → 6.2 | story.v2.5.2.* VI/EN |
| story.5.3 | phuc_anh | lechan | talk; map:destination story_phuong2 | ephemeral choice | story.v2.5.3.* VI/EN |
| story.6.1 | linh_sang | story_phuong2 | goto; talk | read hua_mua_hoa/chi_hoi | story.v2.6.1.* VI/EN |
| story.6.2 | linh_sang | story_phuong2 | talk; photo:saved; talk | read thuong_phuc/treu_phuc; ephemeral caption | story.v2.6.2.* VI/EN |
| story.6.3 | linh_sang | opera-tea | goto; seat:sat; talk; reserved food:eaten or20s; messages; closing | read food_*+spice,ke_ngay/de_anh,tin_linh/nghi_linh | story.v2.6.3.* VI/EN |

Kiểm: schema + node --check; hồi quy flags/ACK/save/authority; quest3/story; pages+wave7; net; npm test server (chỉ SO-9 được ngoại lệ); browser gpulock .sh online+public solo; diag lite/full0JS. Đo đường chơi15ký tự/s, báo thật từng chương, không thêm chờ giả để đạt26–32phút. Xuất từ catalog thành TRUYEN_V2_DUNG.md.

## Chốt ánh xạ runtime sau dựng
Preset NPC4 (namedRole / base): linh_sang=31/P2, phuc_anh=29/P2, thao_hoa=05/P7, truc_so=09/P3, sau_bien3=18/P3. Mỗi cảnh dùng preset tương ứng NPC trong bảng; các vai phụ cùng cảnh lấy story2Anchor, không tạo người dân thứ hai.
Tọa độ public thực thi: tea=(20.1,68.57), flowers=(-16,138), shuttle=(-9,102), port=(829,-916), lechan=(-208,190), phuong=(-12,105); tâm ghế opera-tea=(17.6,68.57). Zone ID story_v2_C_S; i18n node story.v2.C.S.NODE, option có hậu tố lựa chọn.
Bảng trên là ý định dựng ban đầu. Graph thực thi dùng một bước talk conversation với ACK tại node; goto được thực hiện bằng chỉ đường và kiểm khoảng cách khi start/talk online. Di chuyển 2.3→3.1 ở đầu 3.1, không bắt đi khỏi NPC trước claim 2.3.
Ngoại lệ xe được V2_NOTES cho phép: 4.1 nói tại sân trước khi lên V2_3, claim 4.1 rồi xe75s tới cảng; 5.1 nói tại cảng trước khi lên V2_4, claim 5.1 rồi xe75s tới Lê Chân. ID .3 và thưởng chương không thay đổi. Các câu thoại giữ nguyên; không phụ đề giữa chuyến.
Mỗi chương tổng rewards={} (0 tiền/XP/vật phẩm); quà khởi nghiệp đi qua cơ chế ledger cũ. Lựa chọn nằm trong choices.flags và truyền qua mọi cảnh. Cảnh thiếu cờ dùng biến thể đầu; cau_it là mặc định khi chưa có kết quả đá cầu.
