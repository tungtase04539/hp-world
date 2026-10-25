# W-REVIEW-2 · Soát giọng văn vòng 2

Ngày 26/10/2026. Nhánh `d-writing`, HEAD `73fe7a1ef85afffa6a5e968f0c09794c9e920c27`. Đọc nguồn ở `C:/Users/Admin/hp-world-work/phaseD/d-writing`; chỉ ghi báo cáo tại `C:/Users/Admin/hp-world-work/phaseD/writing/W_REVIEW_2.md`.

## Căn cứ và cách soát

Đọc trực tiếp nguyên bản `C:/Users/Admin/hp-world-work/vendor/humanizer/SKILL.md`, metadata 3.1.0; không chạy script vendor. Nguyên bản thực tế có **26 mẫu**, không phải 30. Đủ 30 tiêu chí ở lượt này là 26 mẫu gốc cộng bốn mục 27–30 của HUMANIZE_VI. Không thay quy trình gốc bằng riêng danh sách tiếng Việt.

Đọc HUMANIZE_VI, WRITE_A, VOICES, CLAUDE và quy tắc nội dung liên quan trong KNOWLEDGE; đối chiếu sổ giọng Hải Phòng/tiếng lóng. Đọc W_REVIEW_1 tại worktree và phần W-FIX-1 ở bản bàn giao. W_REVIEW.md ngoài worktree là đề bài mẫu, không phải kết quả vòng khác.

Áp dụng bốn bước gốc: đọc chuỗi và đánh dấu mẫu ở cả câu lẫn cấu trúc; soạn câu thay giữ thông tin; đọc lại thành tiếng trong đầu theo vai, đối chiếu tên/số/địa điểm/phủ định/lời trước; chỉnh phương án cuối rồi tìm lại đối lập, câu chốt, bộ ba, dấu ngang và nhãn. Những câu đề xuất dưới đây đã qua lượt đọc lại, chưa ghi vào game. Một dấu hiệu yếu đứng riêng không đủ lý do sửa. Đây là đánh giá biên tập, không phải phán đoán tác giả AI hay xác nhận ngữ điệu người bản địa.

## Phạm vi

| Nhóm | Nguồn đã soát |
|---|---|
| Truyện | main.json: 18 cảnh chương 1–6; side.json: 19 truyện phụ; dialogues.json: 48 hội thoại và lựa chọn VI/EN; UI story3. Đọc theo chuỗi trao–nhận, không chỉ lọc từ. |
| Nhiệm vụ | daily 30, weekly 8, season 6, jobs 24, collections 38; nhánh thay thế, thời lượng, thành tựu/danh hiệu/quà ghé phố; d4, passport và nhãn liên quan trong i18n. |
| NPC | npcs.json, js/npcs.js; npc_talk_data.js: 40 nghề, sáu vai đời thường, 28 câu chung, hai biến thể trẻ; đối chiếu npc4/dialogue, expand và hook voice_manifest. Hook/QA chưa thu không tính thành người nói mới. |
| Điện thoại / hoạt động | phone/apps, messages, wallet, quan; life, life2 và shared/life*.js; chữ cửa hàng/TTTM, quán, arcade trong js/interior. |
| Mô tả / đồ | landmarks: 27 mô tả và ghi chú; tám món ở shared/quan; cá/diều/check-in, nhãn xe/đồ trong shared/economy, home, interior và i18n. Schema chỉ có tên không bị đòi bịa thêm mô tả. |
| Hội / thư quà | club_app, shared/club; UI thư và bốn mẫu MAIL_TEMPLATES. Tin người chơi nhập và thư chiến dịch lưu ngoài repo không có nội dung để đọc. |

Giữ loại trừ nhập môn mới/Linh theo WRITE-A. Không kiểm trình duyệt/GPU, không chạy game hoặc test, không tạo tác tử con, không sửa nguồn hay commit. Không chứng nhận vừa khung hay âm thanh từ việc đọc chữ.

## Điểm tự nhiên của bản hiện tại

8 là mức dùng được dù còn lỗi cục bộ. Điểm chấm chuỗi hiện tại, chưa tính các đề xuất. EN chấm xuyên nhóm nên lỗi EN cũng có thể ảnh hưởng nhóm chứa nó.

| Nhóm | Điểm /10 | Căn cứ |
|---|---:|---|
| Truyện | 7,7 | Đồ vật và hài khô rõ hơn vòng 1; một số kết cảnh vẫn đáp theo mẫu, summary và lời lựa chọn còn ghép vụng/lệch nội dung. |
| Nhiệm vụ | 7,8 | Rõ đường đi và cách thay thế; chuỗi ngày/sự kiện dày “xem mẫu”; câu đã sửa trong catalog chưa đi hết sang bản thoại trùng. |
| NPC | 7,8 | Chất liệu nghề tốt; lời chung còn lấn giọng, vài cụm nghề chưa thuận miệng, EN tự gắn giờ. |
| Điện thoại | 8,2 | Phần lớn nhãn/trạng thái gọn; một số chỗ gọi tên cơ chế trong lời thường. Không có kịch bản thoại gọi NPC riêng để chấm như đã có. |
| Mô tả | 8,2 | Nhìn chung dễ hình dung; còn câu sai chủ thể và cụm EN dịch cứng. Điểm giọng không xác thực lại lịch sử địa danh. |
| EN | 7,2 | Còn summary chép nhầm cảnh, bản thoại thiếu ý, tổ hợp dịch cứng và giờ tự thêm. |

Bổ sung: hoạt động 8,0; Hội 7,9; bốn mẫu thư/quà 8,4. Bốn mẫu thư không còn đuôi thân quen thừa của vòng trước; không thấy câu cần đề nghị sửa riêng trong mẫu hiện tại.

## Phát hiện và câu đề xuất sau đọc lại

Chỉ số JSON từ 0. JS dùng vị trí cấu trúc/ID, tránh phụ thuộc số dòng. Mã mẫu theo HUMANIZE_VI, kèm danh sách kiểm đúng việc/dữ kiện/người nói/lượt. Bản sao cùng lỗi được nêu phạm vi đồng bộ, không nhân theo số hook. Khi sửa VI cần khớp EN và ngược lại, giữ khóa/biến/nhánh/thưởng/điều kiện.

### V2-001 · Truyện / EN

- **Tệp / khóa:** `content/dot3q/main.json` → `quests[10].summary.en`.
- **Hiện tại:** Hàng Kênh · Mr. Nghiem wants a photograph of the shirt button. Mr. Truc is unsure whether to include the patch in the picture.
- **Đề xuất:** Hàng Kênh · Mr. Truc is keeping the notebooks Mr. Nghiem sent. He asks you to take a button sample to the board outside Đình Hàng Kênh.
- **Lý do:** 10 + Đúng dữ kiện: EN hiện chép summary cảnh chụp áo ở quests[11], khác VI của cảnh này. Câu thay bám summary.vi, không tự đổi điều kiện hay logic.

### V2-002 · Truyện

- **Tệp / khóa:** `content/dot3q/main.json` → `quests[4].summary.vi`.
- **Hiện tại:** Bác Trực nhận nét mực nhưng chưa thấy chiếc kẹp. Một mẩu đồng cong giữ lời giải về gáy sổ.
- **Đề xuất:** Bác Trực nhận ra nét mực của mình nhưng chưa tìm thấy chiếc kẹp. Mẩu đồng cong ấy giúp bác nhớ chuyện gáy sổ.
- **Lý do:** 03, 14, 30: “nhận nét mực”, “giữ lời giải” cùng nén nghĩa và làm bí hiểm một chuyện cụ thể. Giữ nét mực, kẹp, mẩu đồng cong và chuyện gáy sổ.

### V2-003 · Truyện

- **Tệp / khóa:** `content/dot3q/main.json` → `quests[5].summary.vi`.
- **Hiện tại:** Chìa khóa ở bác Trực nhưng hộp trống. Gói giấy mang tới Bảo tàng giúp bác đọc lại việc mình đã quên.
- **Đề xuất:** Bác Trực vẫn giữ chìa khóa, nhưng hộp sổ lại trống. Gói giấy gửi tới Bảo tàng có lời ghi giúp bác nhớ lại.
- **Lý do:** 10, 14: “đọc lại việc mình đã quên” ghép hành động với đối tượng chưa thuận; đọc lời ghi rồi nhớ việc. Giữ hộp trống, chìa và gói gửi Bảo tàng.

### V2-004 · Truyện / EN

- **Tệp / khóa:** `content/dot3q/main.json` → `quests[5].summary.en`.
- **Hiện tại:** Mr. Truc has the key, yet the box is empty. A parcel delivered to the museum recovers his own forgotten note.
- **Đề xuất:** Mr. Truc has the key, but the box is empty. A parcel delivered to the museum contains a note that helps him remember.
- **Lý do:** 10, 14: parcel “recovers his own forgotten note” biến gói giấy thành chủ thể tìm lại ghi chú. Câu thay giữ quan hệ ghi chú giúp bác nhớ.

### V2-005 · Truyện

- **Tệp / khóa:** `content/dot3q/dialogues.json` → `dialogues[3].nodes[6].options[1].text.vi`.
- **Hiện tại:** Mình hỏi bác Trực về vết mực, không hỏi đoán tên?
- **Đề xuất:** Cháu hỏi bác Trực về vết mực nhé?
- **Lý do:** 10, 30 + Đúng lượt: “không hỏi đoán tên” không thành khẩu ngữ rõ nghĩa. Vừa nói tên bị che, lựa chọn hỏi vết mực đã đủ phân biệt; không cần phủ định gượng.

### V2-006 · Truyện / EN

- **Tệp / khóa:** `content/dot3q/dialogues.json` → `dialogues[1].nodes[2].text.en`.
- **Hiện tại:** I used to sort mail. Unnamed paper makes me look for a recipient. An old occupational habit.
- **Đề xuất:** I used to sort mail. Whenever I see a loose sheet with no name, I start looking for someone to send it to. Old habit.
- **Lý do:** 10, 27, 30: “Unnamed paper”, “an old occupational habit” nghe như lời mô tả nghề, mất hài khô của “Bệnh nghề thôi”. Giữ quá khứ phân thư và thói quen tìm nơi nhận.

### V2-007 · Truyện

- **Tệp / khóa:** `content/dot3q/dialogues.json` → `dialogues[2].nodes[5].options[0].text.vi`.
- **Hiện tại:** À, mình xem tiếp nhé.
- **Đề xuất:** Vâng, để cháu xem tiếp.
- **Lý do:** 30 + Giọng: trong quan hệ chị Thảo–cháu đã lập, “mình” tự chỉ người chơi đổi xưng hô giữa chuỗi. Không cấm “mình” khi thật sự mang nghĩa cùng nhau.

### V2-008 · Truyện

- **Tệp / khóa:** `content/dot3q/dialogues.json` → `dialogues[9].nodes[8].options[0].text.vi`.
- **Hiện tại:** Ừ, lúc nào tiện cháu lại ghé.
- **Đề xuất:** Vâng, cháu để cả hai ở đây nhé.
- **Lý do:** 02, 07, 30 + Đúng lượt: Trực vừa trao túi cúc và cuộn chỉ, chưa mời quay lại; nhận đồ cụ thể thay cho câu hẹn chung. Đây là sáu vị trí khác cảnh, cùng một khuôn kết; không thay bằng sáu câu hẹn đồng nghĩa.

### V2-009 · Truyện

- **Tệp / khóa:** `content/dot3q/dialogues.json` → `dialogues[10].nodes[8].options[0].text.vi`.
- **Hiện tại:** Ừ, lúc nào tiện cháu lại ghé.
- **Đề xuất:** Vâng, cháu giữ nguyên đường chỉ vàng.
- **Lý do:** 02, 07, 30 + Đúng lượt: Trực vừa dặn để nguyên đường chỉ; đáp lời dặn thay vì hẹn ghé không được hỏi. Đây là sáu vị trí khác cảnh, cùng một khuôn kết; không thay bằng sáu câu hẹn đồng nghĩa.

### V2-010 · Truyện

- **Tệp / khóa:** `content/dot3q/dialogues.json` → `dialogues[11].nodes[8].options[0].text.vi`.
- **Hiện tại:** Ừ, lúc nào tiện cháu lại ghé.
- **Đề xuất:** Vâng, cháu sang hỏi chuyện chiếc cốc.
- **Lý do:** 02, 07, 30 + Đúng lượt: Lượt trước chỉ sang quán ven hồ; nhận tuyến tiếp đã có, không hẹn quay lại theo khuôn. Đây là sáu vị trí khác cảnh, cùng một khuôn kết; không thay bằng sáu câu hẹn đồng nghĩa.

### V2-011 · Truyện

- **Tệp / khóa:** `content/dot3q/dialogues.json` → `dialogues[12].nodes[8].options[0].text.vi`.
- **Hiện tại:** Ừ, lúc nào tiện mình lại ghé.
- **Đề xuất:** Để mình ngồi thử nhé.
- **Lý do:** 02, 07, 30 + Đúng lượt: Yến vừa mời ngồi thử cách xếp quai; đáp hẹn ghé lại bỏ lửng lời mời hiện tại. Đây là sáu vị trí khác cảnh, cùng một khuôn kết; không thay bằng sáu câu hẹn đồng nghĩa.

### V2-012 · Truyện

- **Tệp / khóa:** `content/dot3q/dialogues.json` → `dialogues[14].nodes[8].options[0].text.vi`.
- **Hiện tại:** Ừ, lúc nào tiện mình lại ghé.
- **Đề xuất:** Cảm ơn bạn, uống xong mình sang Cầu Đất.
- **Lý do:** 02, 07, 30 + Đúng lượt: Yến đưa nước và chỉ sang Cầu Đất; lời đáp nên nhận hai việc đang nói. Đây là sáu vị trí khác cảnh, cùng một khuôn kết; không thay bằng sáu câu hẹn đồng nghĩa.

### V2-013 · Truyện

- **Tệp / khóa:** `content/dot3q/dialogues.json` → `dialogues[15].nodes[8].options[0].text.vi`.
- **Hiện tại:** Ừ, lúc nào tiện cháu lại ghé.
- **Đề xuất:** Vâng, cháu để túi dây vào sổ nhé.
- **Lý do:** 02, 07, 30 + Đúng lượt: Thảo vừa gói dây, đề nghị kẹp vào sổ; đáp vào đồ đang cầm thay vì hẹn chung. Đây là sáu vị trí khác cảnh, cùng một khuôn kết; không thay bằng sáu câu hẹn đồng nghĩa.

### V2-014 · Truyện / EN

- **Tệp / khóa:** `content/dot3q/dialogues.json` → `dialogues[12].nodes[5].options[0].text.en`.
- **Hiện tại:** Keep the old cup for pens and turn the sound cups’ handles out.
- **Đề xuất:** Keep the old cup for pens and turn the handles of the undamaged cups out.
- **Lý do:** 10, 30: “sound cups’ handles” còn ngay lựa chọn dù nodes[6] đã đổi. Sound đúng từ điển nhưng tổ hợp này khó nghe như lời nói trong quán; giữ phân biệt cốc cũ/cốc nguyên.

### V2-015 · Truyện / EN

- **Tệp / khóa:** `content/dot3q/dialogues.json` → `dialogues[12].nodes[8].text.en`.
- **Hiện tại:** Pens in the chipped cup, drinks in the sound ones. Handles all facing out. Try sitting down—no reaching across the tray now.
- **Đề xuất:** The chipped cup is for pens; the undamaged ones are for drinks. All the handles face out now. Try sitting down. You won’t have to reach across the tray.
- **Lý do:** 10, 30: “drinks in the sound ones” tiếp tục tổ hợp cứng ở cuối cảnh. Câu thay giữ đủ công dụng, quai quay ra, lời ngồi thử và không phải với qua khay.

### V2-016 · Nhiệm vụ

- **Tệp / khóa:** `content/dot3q/daily.json` → `quests[0].summary.vi`.
- **Hiện tại:** Khách mới tới ga hay đi vòng. Xem giúp mũi tên trên mẫu nhé. Xem mẫu hoặc hỏi bàn tin; dưới 8 phút, không cần mua đồ.
- **Đề xuất:** Khách mới tới ga hay đi vòng. Xem giúp mũi tên trên mẫu nhé. Có thể xem mẫu hoặc hỏi bàn tin; dưới 8 phút, không cần mua đồ.
- **Lý do:** 07, 30: hai câu liền cùng “Xem ... mẫu”. Làm rõ câu sau là hai phương án, giữ đủ thời lượng và không mua. Rà tương tự summary[1–29], không xóa điều kiện cần thiết chỉ vì lặp.

### V2-017 · Nhiệm vụ / EN

- **Tệp / khóa:** `content/dot3q/daily.json` → `quests[0].steps[0].anyOf[1].text.en`.
- **Hiện tại:** Ask at the desk, or read its note outside the shift.
- **Đề xuất:** Ask at the information desk, or read the note left there if no one is on duty.
- **Lý do:** 10, 27: “read its note outside the shift” dịch từng mảnh, không rõ ai vắng. Chuỗi này lặp ở đủ 30 nhiệm vụ ngày; đồng bộ cùng giá trị, không nhân thành 30 phát hiện.

### V2-018 · Nhiệm vụ / EN

- **Tệp / khóa:** `content/dot3q/dialogues.json` → `dialogues[37].nodes[0].text.en`.
- **Hiện tại:** The sample should be readable from the public standing point.
- **Đề xuất:** You should be able to read the sample from the public path, without going up to the railing.
- **Lý do:** 10, 27 + Đúng dữ kiện: “public standing point” vẫn ở hội thoại dù daily[19] đã sửa; còn mất lời nhắc không cần sát lan can. Dùng đúng câu daily hiện có.

### V2-019 · Nhiệm vụ

- **Tệp / khóa:** `content/dot3q/dialogues.json` → `dialogues[23].nodes[0].text.vi`.
- **Hiện tại:** Chừa phần cửa cho người qua. Mẫu góc ảnh đẹp mà vẫn thấy được lối đi là được.
- **Đề xuất:** Góc ảnh cần thấy rõ lối đi. Chừa cửa cho người qua nhé.
- **Lý do:** 10, 30: “mẫu góc ảnh ... là được” như người biên tập chấm mẫu. daily[5] đã có câu gọn này, bản thoại trùng vẫn sót.

### V2-020 · Nhiệm vụ

- **Tệp / khóa:** `content/dot3q/dialogues.json` → `dialogues[28].nodes[0].text.vi`.
- **Hiện tại:** Cuộn xanh để cạnh mẫu xanh, cuộn vàng để cạnh mẫu vàng. Thế là khỏi tháo cả hộp ra tìm.
- **Đề xuất:** Cuộn xanh để cạnh mẫu xanh, cuộn vàng để cạnh mẫu vàng. Thế là khỏi đổ cả hộp ra tìm.
- **Lý do:** 10, 30: “tháo cả hộp” dễ hiểu là tháo rời vật chứa, đang nói việc lục chỉ. Đồng bộ daily[10] đã đổi sang “đổ”.

### V2-021 · Nhiệm vụ / EN

- **Tệp / khóa:** `content/dot3q/season.json` → `quests[0].summary.en`.
- **Hiện tại:** New arrivals at the station could use a welcome to sit. Read the note, then visit the desk. All six windows open on day one.
- **Đề xuất:** New arrivals at the station need an invitation to sit and wait. Read the note, then visit the desk. All six windows are open from day one.
- **Lý do:** 10, 30: “a welcome to sit” kết hợp từ không tự nhiên; giữ lời mời ngồi đợi, thứ tự và sáu ô cửa từ ngày đầu.

### V2-022 · Nhiệm vụ

- **Tệp / khóa:** `content/dot3q/season.json` → `quests[5].summary.vi`.
- **Hiện tại:** Một góc ảnh có thể giữ cả lối cho người đến sau. Đọc lời nhắn rồi ghé bàn tin. Cả sáu ô cửa mở từ ngày đầu.
- **Đề xuất:** Góc ảnh cần thấy cả lối đi cho người đến sau. Đọc lời nhắn rồi ghé bàn tin. Cả sáu ô cửa mở từ ngày đầu.
- **Lý do:** 03, 14: “góc ảnh ... giữ cả lối” làm ẩn ý che quan hệ chụp có lối đi trong khung. Giữ lời nhắn và điều kiện sự kiện.

### V2-023 · Nhiệm vụ / EN

- **Tệp / khóa:** `content/dot3q/season.json` → `quests[5].summary.en`.
- **Hiện tại:** A photo can leave room for the next visitor’s way in. Read the note, then visit the desk. All six windows open on day one.
- **Đề xuất:** The photo needs to show the path for the next visitor. Read the note, then visit the desk. All six windows are open from day one.
- **Lý do:** 10, 14: “leave room for the next visitor’s way in” mơ hồ giữa chỗ trong ảnh và chỗ ngoài đời. Đồng bộ đề xuất VI trên.

### V2-024 · Nhiệm vụ / EN

- **Tệp / khóa:** `content/dot3q/collections.json` → `quests[31].summary.en`.
- **Hiện tại:** A seven-day Vietnam calendar loop. Missing a day keeps earlier gifts.
- **Đề xuất:** A seven-day cycle based on the calendar in Vietnam. If you miss a day, you keep the gifts you have already claimed.
- **Lý do:** 10, 11: “Missing a day keeps earlier gifts” cho việc bỏ ngày thành chủ thể giữ quà; “calendar loop” như nhãn kỹ thuật. Lặp cùng chuỗi ở quests[32–37]; giữ bảy ngày và quà đã nhận.

### V2-025 · Nhiệm vụ / EN

- **Tệp / khóa:** `content/dot3q/jobs.json` → `quests[3].summary.en`.
- **Hiện tại:** A city character needs a ride, with public pickup and drop-off points. Level 1 job.
- **Đề xuất:** A passenger in town needs a ride. Pickup and drop-off points are both in public places. Level 1 job.
- **Lý do:** 10, 25: “A city character” lộ cách phân loại NPC trong lời giao việc. Dùng passenger như chính steps; áp cùng ý ở quests[4–5] với đúng cấp 5/10, không đổi cấp.

### V2-026 · NPC / EN

- **Tệp / khóa:** `js/npc_talk_data.js` → `14:work:0.en / occupations[14][0][1]`.
- **Hiện tại:** Take in the streets at a gentle cyclo pace.
- **Đề xuất:** Fancy a ride in the cyclo? We can take it slowly and enjoy the streets.
- **Lý do:** 16, 30: VI đã thành lời mời cho khách đáp, EN vẫn như câu quảng bá “gentle cyclo pace”. Giữ đi một vòng/ngắm phố thong thả.

### V2-027 · NPC / EN

- **Tệp / khóa:** `js/npc_talk_data.js` → `24:work:0.en`.
- **Hiện tại:** A whole morning at my desk. A little walk to stretch my back.
- **Đề xuất:** Been at my desk for hours. A little walk to stretch my back.
- **Lý do:** 10 + Đúng dữ kiện: VI “cả buổi” không xác quyết sáng; câu nghề có when:{} nên morning tự thêm thời điểm. Giữ ngồi lâu và đi giãn lưng.

### V2-028 · NPC / EN

- **Tệp / khóa:** `js/npc_talk_data.js` → `angler:work:0.en`.
- **Hiện tại:** Float’s not moving. Looks like another afternoon watching the water.
- **Đề xuất:** The float’s not moving. Looks like I’ll mostly be watching the water again.
- **Lý do:** 10 + Đúng dữ kiện: tự thêm afternoon trong câu nghề không có điều kiện giờ. Giữ lời đùa tự nhận ngắm nước là chính.

### V2-029 · NPC

- **Tệp / khóa:** `js/npc_talk_data.js` → `28:work:0.vi`.
- **Hiện tại:** Mình so màu chỉ vào vải nhé, chọn dưới sáng cho rõ.
- **Đề xuất:** Để mình đặt sợi chỉ cạnh vải, ra chỗ sáng xem màu cho rõ nhé.
- **Lý do:** 10, 30: “so màu ... vào vải”, “dưới sáng” cùng chưa thuận miệng. Giữ so màu và ánh sáng, không thêm màu mới.

### V2-030 · NPC

- **Tệp / khóa:** `js/npc_talk_data.js` → `06:work:3.vi`.
- **Hiện tại:** Túi nhẹ thôi, đừng ép rau nhá.
- **Đề xuất:** Để túi lỏng thôi, đừng ép rau nhá.
- **Lý do:** 10, 14: “túi nhẹ” nói trọng lượng, không nói cách chứa tránh ép rau; EN đã là Keep the bag loose. Làm rõ trạng thái túi.

### V2-031 · NPC

- **Tệp / khóa:** `js/npc_talk_data.js` → `COMMON_TALK[3][0] / mọi role:social:3.vi`.
- **Hiện tại:** Đi thong thả, mình còn gặp nhau mà.
- **Đề xuất:** Đi thong thả nhé.
- **Lý do:** 02, 07, 30: đuôi hứa thân quen chia cho mọi nghề, cả NPC mới gặp, làm các giọng cùng chốt. Bỏ đuôi, EN tương ứng Take your time. Không thêm địa phương để bù.

### V2-032 · Điện thoại / hoạt động

- **Tệp / khóa:** `js/life2.js` → `render → fishing, đoạn hướng dẫn`.
- **Hiện tại:** Chỉ câu trên sông Cấm, Lạch Tray, Tam Bạc. Hồ cảnh quan trong phố để ngắm thôi nhé. Ngồi cạnh nhau thì cứ trò chuyện gần.
- **Đề xuất:** Chỉ câu trên sông Cấm, Lạch Tray, Tam Bạc. Hồ cảnh quan trong phố để ngắm thôi nhé. Ngồi gần nhau thì có thể trò chuyện.
- **Lý do:** 10, 27: “trò chuyện gần” là tên cơ chế lọt vào câu nói. Giữ ba sông và giới hạn hồ, diễn đạt khoảng cách bằng tiếng thường.

### V2-033 · Hội

- **Tệp / khóa:** `js/club_app.js` → `errors.voice_unavailable[0]`.
- **Hiện tại:** Mic hội mở khi máy chủ hỗ trợ.
- **Đề xuất:** Máy chủ này chưa hỗ trợ mic Hội.
- **Lý do:** 25, 27, 30: kiểu “mở khi hỗ trợ” đã sửa ở gọi thoại/ảnh dự thi nhưng còn tại mic Hội. Báo trạng thái hiện tại, không hứa mốc triển khai.

### V2-034 · Hội / EN

- **Tệp / khóa:** `js/club_app.js` → `errors.voice_unavailable[1]`.
- **Hiện tại:** Club voice opens when supported by the server.
- **Đề xuất:** Club voice chat is not available on this server.
- **Lý do:** 10, 25: voice opens dịch theo động từ “mở”. Nói trực tiếp trạng thái, đồng bộ VI trên.

### V2-035 · Hội

- **Tệp / khóa:** `js/club_app.js` → `render → if(pending), trước nút gửi lại`.
- **Hiện tại:** Có lượt chưa rõ kết quả. Gửi lại cùng mã trước khi làm việc mới.
- **Đề xuất:** Chưa biết lượt vừa rồi đã xong chưa. Bấm Gửi lại lượt này trước khi làm việc khác nhé.
- **Lý do:** 25, 27, 30: “cùng mã” buộc nghĩ về request ID dù nút tự giữ mã. Chỉ đúng nút có thật, giữ yêu cầu gửi lại trước việc mới.

### V2-036 · Hội / EN

- **Tệp / khóa:** `js/club_app.js` → `remind → body, nhánh en`.
- **Hiện tại:** meeting in two minutes.
- **Đề xuất:** starting within the next two minutes.
- **Lý do:** 10 + Đúng dữ kiện: lời nhắc chạy với 0 <= delta <= 120000, không luôn đúng hai phút. Câu thay giữ khoảng hai phút, tránh xác quyết sai thời điểm.

### V2-037 · Mô tả / EN

- **Tệp / khóa:** `js/shared/quan.js` → `DISHES che.storyEn`.
- **Hiện tại:** A cool sweet cup after a walk through town.
- **Đề xuất:** A cup of cool chè to enjoy while resting after a walk through town.
- **Lý do:** 10, 14: sweet cup biến vật chứa thành món ngọt không rõ là gì. Giữ tên món, nhiệt độ và nghỉ sau đi phố; không thêm đậu/thạch.

### V2-038 · Mô tả / EN

- **Tệp / khóa:** `js/landmarks.js` → `LANDMARKS thcstp.text.en`.
- **Hiện tại:** Trần Phú Secondary School is near the central gardens and Tam Bạc Lake, within walking distance of the lake and surrounding streets.
- **Đề xuất:** Trần Phú Secondary School is near the central gardens and Tam Bạc Lake. You can walk from here to the lake and the surrounding streets.
- **Lý do:** 07, 30: hai quan hệ near ... Lake, within walking distance of the lake chồng trong một câu. Tách như VI thành vị trí rồi hướng đi, giữ các nơi được nhắc.

### V2-039 · Mô tả

- **Tệp / khóa:** `js/landmarks.js` → `LANDMARKS port.text.vi`.
- **Hiện tại:** Cảng Hải Phòng nằm bên sông Cấm, với những dãy cần cẩu và container làm việc ngày đêm. Nhìn từ khu vực công cộng ven sông, bạn sẽ thấy một phần nhịp sống của thành phố Cảng.
- **Đề xuất:** Cảng Hải Phòng nằm bên sông Cấm, có những dãy cần cẩu và container. Công việc ở cảng diễn ra cả ngày lẫn đêm; từ khu vực công cộng ven sông, bạn có thể nhìn thấy một phần hoạt động ấy.
- **Lý do:** 10, 14, 15: container không “làm việc”; đuôi nhịp sống chung chung giảng ý nghĩa. Gắn ngày đêm với công việc cảng, giữ góc nhìn công cộng và các chi tiết đã có.

## Kiểm lại xuyên cảnh

Có **39 phát hiện cụ thể**, không nhân số theo hook hoặc bản sao chung. Ngưỡng 10 câu đã vượt ngay cả khi bỏ các đề nghị thiên về nhịp. Ưu tiên sửa: EN nhầm cảnh → bản thoại thiếu ý/chưa đồng bộ → EN tự thêm giờ → đáp đúng lượt → cụm dịch và nhịp khuôn. Các câu kết V2-008–013 có đề xuất riêng theo vật/việc đang nói; không thay đồng loạt bằng những lời hẹn đồng nghĩa.

Không coi lặp tự nó là lỗi: giữ điều kiện dưới 8 phút/không mua, số chặng, nhãn danh hiệu, lời ngoài ca và phương án đọc bảng. Chuỗi “Chuyện này bắt đầu từ đâu?” có thể giữ khi đúng chức năng hỏi thêm; chỉ sửa lúc câu đáp hoặc quan hệ bị lệch. Không bắt mọi NPC thêm câu cửa miệng để chứng tỏ khác giọng.

Quan sát STORY_ROLES của vòng trước vẫn còn: Mận dùng nhóm hướng dẫn viên, Thảo dùng nhóm bán hoa tươi, Trực dùng nhóm sách cũ. VOICES không tự chặn được lời nghề khác truyện. Đây là giới hạn đã ghi ở vòng 1, không đếm lại thành phát hiện mới hoặc đề nghị sửa toàn nghề để chữa một vai. Chưa có bằng chứng runtime về mọi tổ hợp được chọn trong lượt này.

Giữ những câu có giọng: Nghiêm dùng bút chì để còn tẩy; Thảo đùa bó hoa to bằng chị; người chơi cờ xếp xong vẫn chưa biết đi quân nào. Không cần thêm đùa, pha N/L hay rải nhể/nhá. Chất Hải Phòng đến từ quan hệ, việc cụ thể và địa danh, không phải mỗi câu phải có từ địa phương. Giữ đối lập cốc mẻ/cốc nguyên, phong bì chưa dán, nét đèn hở và ba màu khi mang thông tin.

Đã rà đủ tiêu chí 01–30; không ép mỗi mẫu phải có phát hiện. Không gắn lỗi máy móc cho đối lập có dữ kiện, bộ ba có ba vật thật, dấu ngang trong tên/tuyến, nhãn UI cần thiết hay lời chào có vai giao tiếp. Nổi bật vòng này là 02/07/10/14/25/27/30 cùng kiểm đúng dữ kiện/đúng lượt. Không dùng số phát hiện để kết luận ai viết bằng AI.

Các ghi chú địa danh còn có phần nhắc lại mô tả (Chợ Sắt, khoảng cách Trần Phú, tuổi trường Ngô Quyền). Không bịa một “fact” mới để thay cho đủ. Cần biết cách hai trường được hiển thị cùng nhau trước khi quyết định gộp/cắt. Một số chữ nội thất dùng VI ở cả giao diện EN là vấn đề nối song ngữ cần soát riêng khi sửa; viết câu EN trong báo cáo không có nghĩa đã sửa được cách chọn ngôn ngữ.

Lượt đọc lại câu thay kiểm tên, vật, người nhận, số lượng, địa điểm, phủ định và thời hạn; không thêm lịch sử/nguồn/thương hiệu/phần thưởng. Không xác nhận tràn khung thực tế, âm thanh thu sẵn hoặc thư chiến dịch ngoài repo. Chỉ ghi báo cáo ngoài worktree, không sửa nội dung, không commit/push/phát hành. Kết luận theo đúng ngưỡng: còn nhóm dưới 8 và còn ít nhất 10 câu đáng sửa.

KẾT LUẬN: CẦN SỬA

## Đã sửa

W-FIX-2 · 26/10/2026 · Nhánh d-writing, đối chiếu bản trước sửa `73fe7a1e`.

- Đã sửa đủ V2-001–039; đối chiếu trực tiếp xác nhận cả 39 vị trí đã đổi. Đồng bộ 30 lời hướng dẫn ngoài ca, 30 summary ngày, bảy summary quà ghé phố, ba cấp nghề chở khách và sáu summary sự kiện. Giữ riêng summary cảnh mang mẫu cúc và cảnh chụp áo vốn có EN trùng nhau.
- Đồng bộ EN của các lời đáp VI; câu kết nhận đúng túi cúc, đường chỉ, chuyện chiếc cốc, lời mời ngồi, nước uống và túi dây. Rà thêm cảnh 5.2, 6.2, 6.3: đáp về góc bàn, dòng viết tiếp và lời mời quay lại khi mỏi chân; giữ cháu với chị Thảo. Sửa thêm EN người quét phố tự thêm buổi sáng, mô tả cảng đủ việc ngày đêm, summary gáy sổ và lời gửi lại của Hội.
- Đọc trực tiếp Humanizer 3.1.0 rồi áp dụng đủ bốn bước: đánh dấu mẫu ở câu/chuỗi cảnh, viết lại, đọc lại theo vai và đối chiếu dữ kiện, sửa bản cuối rồi tìm lại đối lập, câu chốt, bộ ba, dấu ngang, nhãn. Kết hợp HUMANIZE_VI và VOICES; không chạy script vendor. Giữ các đối lập có thông tin, ba sông thật và điều kiện nhiệm vụ; không thêm tiếng lóng hay giả giọng. Thêm chín cặp trước→sau vào SAMPLES.md.
- Lint bổ sung js/life2.js và kiểm riêng template literal nhắc Hội trước khi so code bất biến. Không đổi khóa, biến, nhánh, thưởng, điều kiện, logic runtime hoặc nhập môn/Linh. Chưa kiểm tràn khung thực tế hay âm thanh; độ dài dưới đây là kiểm tĩnh.

| Kiểm | Kết quả |
|---|---|
| Lint dấu + độ dài: `node tools/qa/writing_content.mjs --base 73fe7a1e` | Đạt: 128 chuỗi đổi, dài nhất 184/280 ký tự; NFC, Unicode, biến và hook N4; dữ liệu ngoài chữ, logic và nhập môn không đổi. |
| `node tools/check_i18n.mjs` | Đạt: khóa, chữ, Unicode và placeholder. |
| `node tools/qa/dot3q_content.mjs` | Đạt: 143 nhiệm vụ, 14 bước, 48 hội thoại, 11 NPC, 14 dấu. |
| `node --check` life2.js + club_app.js; `git diff --check` | Đạt. |
| `tests/net`, register.mjs, concurrency 1 | 438 bài: **435 đạt, 2 lỗi, 1 bỏ qua**. |
| roadprobe chạy riêng sau lượt toàn mạng | **12/12 đạt**; giữ kết quả lỗi của lượt toàn mạng. |
| Pages + wave7, `ESBUILD_WORKER_THREADS=0` | **79 đạt, 1 bỏ qua, 0 lỗi** (80 bài). |

Hai lỗi của lượt toàn mạng là roadprobe (ngưỡng thời gian truy vấn) và traffic16_sim (40 xe không tiến đủ 1 m trong hơn 150 giây). Cả hai đã được ghi ở W-FIX-1/WRITE_A_REPORT; các tệp triển khai và bài kiểm tương ứng không đổi trong lượt sửa chữ này. Roadprobe qua khi chạy riêng; không kết luận bộ mạng toàn xanh hoặc coi mô phỏng giao thông đã được sửa. Nametags qua trong lượt toàn mạng này.

Bằng chứng ngoài worktree: `C:/Users/Admin/hp-world-work/phaseD/writing/w-fix-2-*.log`, `w-fix-2-changes.json`, `w-fix-2-proposals.json`. Bản báo cáo bàn giao tại `C:/Users/Admin/hp-world-work/phaseD/writing/W_REVIEW_2.md` và bản lưu cùng commit ở worktree có cùng nội dung. Không mở trình duyệt, không chạy script vendor, không tạo tác tử con, không push/phát hành.
