# W-REVIEW-3 · Soát giọng văn vòng 3

Ngày 26/10/2026. Nguồn: `C:/Users/Admin/hp-world-work/phaseD/d-writing`, nhánh `d-writing`, HEAD `5c0329d0` (W-FIX-2). Báo cáo duy nhất ghi tại `C:/Users/Admin/hp-world-work/phaseD/writing/W_REVIEW_3.md`. Không sửa nguồn, không commit, không chạy game/script vendor, không mở trình duyệt, không tạo tác tử con.

## Căn cứ và quy trình

Đọc trực tiếp và áp dụng Humanizer nguyên bản `C:/Users/Admin/hp-world-work/vendor/humanizer/SKILL.md`, phiên bản 3.1.0; HUMANIZE_VI.md, WRITE_A.md ở thư mục bàn giao; VOICES.md và W_REVIEW_1/2 cùng phần ghi nhận W-FIX-1/2; CLAUDE.md, các quy tắc nội dung liên quan trong KNOWLEDGE.md và hai sổ giọng Hải Phòng/tiếng lóng ai33.

Nguyên bản thực tế có **26 mẫu**. Đủ 30 tiêu chí ở đây là 26 mẫu gốc cùng bốn mục 27–30 của HUMANIZE_VI. Mục 10 tiếng Việt là ghép từ theo khuôn dịch, khác mục hyphen của nguyên bản; các mã dưới đây chỉ HUMANIZE_VI. Không thay nguyên bản bằng danh sách kiểm tiếng Việt.

Đã thực hiện bốn bước gốc trên nội dung và phương án trong báo cáo: (1) đọc và đánh dấu ở cả câu lẫn chuỗi cảnh; (2) soạn lại giữ thông tin; (3) đọc thành tiếng trong đầu theo người nói, đối chiếu dữ kiện và tìm lại đối lập/câu chốt/bộ ba/dấu ngang/nhãn; (4) chốt phương án sau đọc lại. Đọc thêm lượt đối chiếu lời trước–lời đáp và VI–EN. Không đánh lỗi vì một từ yếu đứng riêng, không dùng dấu hiệu để suy ra tác giả AI. Đây là đánh giá biên tập chữ, chưa phải nghe duyệt giọng bản địa.

## Phạm vi đã soát

| Nhóm | Nguồn và cách đọc |
|---|---|
| Truyện | `content/dot3q/main.json`: 18 cảnh chương 1–6; `side.json`: 19 truyện phụ; `dialogues.json`: 48 hội thoại, cả lựa chọn, đọc theo speakerId và lượt đáp; `js/ui/story3.js`. |
| Nhiệm vụ | daily 30, weekly 8, season 6, jobs 24, collections 38; đọc cả anyOf, summary, tên, bước, nhãn thành tựu/danh hiệu; d4, passport và các chuỗi nhiệm vụ/nấu ăn trong i18n. Giữ loại trừ nhập môn mới/Linh theo WRITE-A. |
| NPC | npcs.json và bio thực sự được story3 hiển thị; NPC_DATA ngoài Linh; npc_talk_data: 40 nghề, sáu vai đời thường, 28 câu xã giao và hai biến thể trẻ. Các bản hook trùng không tính thành người nói mới. |
| Điện thoại | apps, messages, registry, moto, wallet, quan: danh bạ, gợi ý việc, trạng thái gọi, thư và thông báo. Cuộc gọi NPC hiện không có kịch bản hội thoại riêng; không giả định đã có lời thoại để chấm. |
| Mô tả / hoạt động | 27 địa danh cùng fact; tám món Quán; tên đồ/xe/nội thất; mô tả cá, diều và gợi ý ảnh; life/life2/shared và chữ trong cửa hàng/TTTM/arcade. Nhiều đồ/xe chỉ có tên, không có trường mô tả riêng. |
| Hội / thư quà | club_app/shared club: nhãn, lời nhắc, lỗi, hoạt động, manh mối; messages và bốn MAIL_TEMPLATES. Thư chiến dịch trên máy chủ và tin do người chơi nhập không có bản văn trong repo để soát. |

Các bản sao cùng câu được nêu phạm vi đồng bộ thay vì nhân số lỗi. Đọc chữ và đường hiển thị trong nguồn; không xác nhận vừa khung, âm thanh hay mọi tổ hợp lời ngẫu nhiên bằng kiểm runtime.

## Điểm tự nhiên hiện tại

Chấm bản đang có, chưa tính câu đề xuất. 8 là mức dùng được, vẫn có thể còn lỗi cục bộ. EN chấm xuyên nhóm.

| Nhóm bắt buộc | Điểm /10 | Nhận định |
|---|---:|---|
| Truyện | 8,1 | Vật và hành động đã rõ; câu đáp chương 4–6 tốt hơn. Còn kết ngang vai, câu hỏi nhắc lại điều vừa được trả lời và một lời chuyển việc đổi người thực hiện. |
| Nhiệm vụ | 8,1 | Phương án ngoài ca, thời gian và đường đi rõ. Còn vài cụm EN lắp từ, tên thành tựu lệch truyện gốc; một số bước nghe như nhãn thao tác. |
| NPC | 7,9 | Nét nghề có chất liệu; bio còn lộ chỉ dẫn biên tập, một vài câu nghề chưa thuận miệng. Giọng chung vẫn lấn thói quen riêng. |
| Điện thoại | 8,2 | Phần lớn ngắn và hiểu ngay. Còn lời gợi ý việc EN gượng và nhãn chưa chuyển ngôn ngữ. Không chấm cuộc gọi NPC như một kịch bản chưa tồn tại. |
| Mô tả | 8,3 | Đa số cụ thể, bớt quảng cáo. Vài chỗ EN mơ hồ về ai/đâu; không tái xác minh lịch sử trong lượt soát giọng. |
| EN | 7,8 | Còn tên áo sai vật, tổ hợp từ dịch cứng và ý bị rút mất. Chữ VI xuất hiện trong chế độ EN ở nội thất là vấn đề nối ngôn ngữ có bằng chứng nguồn. |

Bổ sung: hoạt động 8,1; Hội 8,2; bốn mẫu thư/quà 8,5. Không cần sửa riêng bốn mẫu thư hiện tại. Không ép thêm hài hay tiếng địa phương để nâng điểm.

## Phát hiện và đề xuất

Chỉ số JSON tính từ 0. Đề xuất chưa áp dụng. Giữ nguyên ID, khóa, biến, dữ liệu ngoài chữ và logic. Mỗi mục là một vấn đề biên tập; một mục có thể áp dụng tại nhiều bản sao được chỉ rõ. Ưu tiên A: đổi/mất ý hoặc sai lượt; B: giọng, cách ghép từ, bản nháp; C: nối ngôn ngữ cần xử lý khi triển khai.

### V3-001 · A · Truyện: ai sang hỏi bác Trực?

- Tệp/vị trí: `content/dot3q/dialogues.json`, `dialogues[3].nodes[8].text.vi`.
- Hiện tại: “Chú hỏi bác Trực về cách khâu thôi. Không bắt bác nhớ cả người từng đi ngang lối này.”
- Đề xuất: “Cháu hỏi bác Trực về cách khâu thôi nhé. Không cần bắt bác nhớ cả người từng đi ngang lối này.”
- Lý do: 14, 30 + đúng lượt/người làm. Người chơi vừa chọn “Cháu hỏi bác Trực về vết mực nhé?”, lượt sau cũng nhận mang trang đi. “Chú hỏi” đổi người thực hiện, không phải nét giọng. EN đồng bộ: “Ask Mr. Truc about his stitching. No need to make him identify every passerby.”

### V3-002 · B · Truyện: hỏi lại nơi vừa được chỉ

- Vị trí: `dialogues.json`, `dialogues[6].nodes[2].options[0].text.vi`.
- Hiện tại: “Cháu muốn biết hai tờ đang nằm ở đâu.”
- Đề xuất: “Vâng, bác có bản chép thì cho cháu xem với.”
- Lý do: 26, 30 + đúng lượt. Bác vừa nói bìa ở điểm hẹn gần Đền Nghè và có bản chép, nên hỏi lại chỗ nằm không đón lời. Câu mới nhận lời đề nghị, không tuyên bố đã hoàn thành bước đọc. EN: “Could I see your copy, please?”

### V3-003 · B · Truyện: kết lời với bác Nghiêm

- Vị trí: `dialogues.json`, `dialogues[1].nodes[10].options[0].text.vi`.
- Hiện tại: “Cảm ơn nhé, hẹn gặp lại.”
- Đề xuất: “Cháu cảm ơn bác, cháu sang hỏi chị Thảo đây.”
- Lý do: 07, 30 + đúng người nói. Chuỗi đã xác lập bác–cháu; bỏ đại từ rồi thêm “nhé” ở câu này nghe ngang hàng. Tuyến sang Thảo đã có ở node 9. EN: “Thank you. I’ll go and ask Ms. Thao.”

### V3-004 · B · Truyện: kết lời với chị Thảo

- Vị trí: `dialogues.json`, `dialogues[2].nodes[10].options[0].text.vi`.
- Hiện tại: “Cảm ơn nhé, hẹn gặp lại.”
- Đề xuất: “Cháu cảm ơn chị. Cháu mang trang này sang chú Lộc nhé.”
- Lý do: 07, 30 + đúng quan hệ. Cùng khuôn chào kết như Nghiêm/Trực/Lộc dù đồ đang trao khác nhau. Dùng việc chuyển trang 4 vừa được nhờ ở node 9. EN: “Thank you. I’ll take this page to Mr. Loc.”

### V3-005 · B · Truyện: kết lời với chú Lộc

- Vị trí: `dialogues.json`, `dialogues[3].nodes[10].options[0].text.vi`.
- Hiện tại: “Cảm ơn nhé, hẹn gặp lại.”
- Đề xuất: “Vâng, cháu sang Chợ Sắt đây.”
- Lý do: 07, 30 + đúng người nói/lượt. Nhận việc đi Chợ Sắt đã nói ở node 9, giữ nhịp ngắn trước khi đi. EN: “I’ll head over to Chợ Sắt, then.”

### V3-006 · B · Truyện: kết lời với bác Trực

- Vị trí: `dialogues.json`, `dialogues[4].nodes[10].options[0].text.vi`.
- Hiện tại: “Cảm ơn nhé, hẹn gặp lại.”
- Đề xuất: “Vâng, bác lau kẹp đi, cháu ngồi đợi.”
- Lý do: 07, 30 + đúng lượt. Node 9 người chơi vừa chọn chờ bác lau kẹp và nghe chuyện hộp. Hẹn gặp lại ở node 10 cắt ngang ý chờ ấy. EN: “I’ll wait here while you clean the clip.”

### V3-007 · B · Truyện: kết chuyện hộp sổ

- Vị trí: `dialogues.json`, `dialogues[5].nodes[10].options[0].text.vi`.
- Hiện tại: “Cảm ơn nhé, hẹn gặp lại.”
- Đề xuất: “Cháu cảm ơn bác. Cháu đi tìm hai trang còn lại nhé.”
- Lý do: 07, 30. Khép việc theo cặp 5–6 đã được chỉ gần Đền Nghè, giữ bác–cháu. “Hai trang” ở đây là cặp đang cần tìm, không nói cả cuốn chỉ thiếu hai trang. EN: “Thank you. I’ll go and look for pages 5 and 6.”

### V3-008 · B · Truyện: kết chuyện hai trang

- Vị trí: `dialogues.json`, `dialogues[6].nodes[10].options[0].text.vi`.
- Hiện tại: “Cảm ơn nhé, hẹn gặp lại.”
- Đề xuất: “Vâng, cháu cầm nhẹ thôi. Cháu sang chú Lộc đây.”
- Lý do: 07, 30. Nhận lời dặn “Nhẹ thôi” và tuyến trang 7 đã có. EN: “I’ll be careful with it. I’m off to see Mr. Loc.”

### V3-009 · B · Truyện: kết lời hẹn ghép sổ

- Vị trí: `dialogues.json`, `dialogues[7].nodes[10].options[0].text.vi`.
- Hiện tại: “Cảm ơn nhé, hẹn gặp lại.”
- Đề xuất: “Vâng, cháu nhắn mọi người hẹn ở Nhà hát lớn.”
- Lý do: 07, 30. Trả lời đúng việc vừa nhờ chuyển lời, giữ chú–cháu và địa điểm. EN: “I’ll tell everyone we’re meeting at Nhà hát lớn.”

### V3-010 · B · NPC: bio cô Mận lộ ghi chú giọng

- Vị trí: `content/dot3q/npcs.json`, `npcs[0].bio.vi`; `js/ui/story3.js` render trực tiếp `npc.bio`.
- Hiện tại: “Trực bàn tin ga; tinh ý, thương khách muộn. Nói ngắn, hay bảo ‘khoan đã’; nhớ người qua chiếc ghế họ ngồi.”
- Đề xuất: “Cô Mận trực bàn tin ga, hay nán lại với khách muộn. Cô thường bảo ‘khoan đã’ rồi nhắc người ta ngồi xuống; nhìn chiếc ghế là cô nhớ người từng ngồi.”
- Lý do: 25, 30. “Nói ngắn” là ghi chú điều khiển diễn xuất; kể hành vi đã có thay cho mô tả cách viết. EN cũng bỏ lối lý lịch rút gọn: “Ms. Man works at the station information desk and often stays for late arrivals. She’ll say ‘wait a moment’ and offer a seat. The chairs remind her of the people who sat there.”

### V3-011 · B · NPC: bio bác Nghiêm

- Vị trí: `npcs.json`, `npcs[1].bio.vi`.
- Hiện tại: “Người phân loại thư đã nghỉ; cẩn thận, hài khô. Hay nói ‘để bác kiểm’; luôn chừa phong bì mở tới khi chắc nơi nhận.”
- Đề xuất: “Bác Nghiêm đã nghỉ việc phân thư. Bác hay bảo ‘để bác kiểm’, giữ phong bì mở đến khi chắc nơi nhận. Thỉnh thoảng bác đùa một câu tỉnh bơ.”
- Lý do: 25, 27, 30. “Hài khô” là thuật ngữ cho người viết; “chừa phong bì mở” ghép chưa thuận. EN: “Mr. Nghiem is a retired mail sorter. He’ll say ‘let me check’ and leave the envelope open until he’s sure where it belongs. His jokes come with a straight face.”

### V3-012 · B · NPC: bio chú Lộc

- Vị trí: `npcs.json`, `npcs[3].bio.vi`.
- Hiện tại: “Người chăm lối dạo hồ; thích câu đố, chịu nhận mình đoán sai. Hay mở ‘đố cháu nhé’; ngừng tay chổi để nghe câu trả lời.”
- Đề xuất: “Chú Lộc chăm lối dạo bên hồ, thích đố người qua đường. ‘Đố cháu nhé’, chú bảo rồi dừng chổi nghe đáp. Đoán trượt thì chú nhận ngay.”
- Lý do: 25, 30. “Hay mở” nói về kỹ thuật mở câu; “ngừng tay chổi” nghe ráp từ. Giữ chổi, câu đố, thói quen nghe và nhận sai. EN: “Mr. Loc looks after the lakeside path and likes to pose riddles. ‘A puzzle for you,’ he’ll say, pausing his sweeping to listen. He admits it when his guess is wrong.”

### V3-013 · B · NPC: giọng thợ ảnh EN

- Vị trí: `js/npc_talk_data.js`, `occupations['29'][0][1]`.
- Hiện tại: “The tree shade looks gentle from this angle.”
- Đề xuất: “The shade under the trees looks lovely from here.”
- Lý do: 10, 30. “Shade looks gentle” bê “dịu mắt” sang tính chất vật lý không thuận miệng. Giữ góc nhìn và bóng cây, không thêm ánh sáng/giờ. Đồng bộ hook chứa đúng câu nếu có.

### V3-014 · B · NPC: cuốn vở gọn

- Vị trí: `npc_talk_data.js`, `occupations['23'][3]`.
- Hiện tại VI: “Cuốn vở gọn nhìn cũng vui mắt nhể.” EN: “A tidy notebook is pleasing to look at.”
- Đề xuất VI: “Vở gọn gàng thế này, nhìn cũng thích nhể.” EN: “Nice to see a notebook this tidy.”
- Lý do: 10, 27, 30. “Cuốn vở gọn” thiếu tự nhiên; EN dùng kết cấu phán nhận trang trọng hơn câu giáo viên chuyện trò. Giữ nhận xét về vở, không thêm thành tích người chơi.

### V3-015 · B · NPC: đường lên tàu

- Vị trí: `npc_talk_data.js`, `occupations['20'][2][1]`.
- Hiện tại: “Watch the boarding path and take your time.”
- Đề xuất: “Watch your step as you board. Take it slowly.”
- Lý do: 10, 30. “Boarding path” như nhãn sơ đồ, không phải lời thuyền trưởng nhắc bước lên. Giữ đi chậm và chú ý lối lên, không tự thêm lan can ở câu này.

### V3-016 · B · NPC: lời nhắc khuya EN

- Vị trí: `npc_talk_data.js`, `COMMON_TALK[14][1]`, nhân sang các vai social:14.
- Hiện tại: “Let us speak softly at this late hour.”
- Đề xuất: “Keep your voice down a little. It’s late.”
- Lý do: 27, 30. “Let us… at this late hour” tròn bài, trang trọng so với “Giờ này nói khẽ cho phố yên nhá”. Giữ điều kiện late hiện hữu, không áp cho mọi giờ.

### V3-017 · A · Nhiệm vụ/EN: tên áo đổi thành áo khoác

- Vị trí: `content/dot3q/collections.json`, `quests[12].title.en`, cùng tên truyện được nhắc trong `summary.en`, `steps[0].text.en`.
- Hiện tại lần lượt: “Story keeper · A coat to wear again”; “Finish ‘A coat to wear again’, then collect a keepsake title at the desk.”; “Visit the desk for your ‘A coat to wear again’ title.”
- Đề xuất: “Story keeper · A shirt to wear again”; “Finish ‘A shirt to wear again’, then collect a keepsake title at the desk.”; “Visit the desk for your ‘A shirt to wear again’ title.”
- Lý do: 10 + đúng dữ kiện. Tên chính `main.quests[11].title.en` là “A shirt to wear again”, cảnh cũng nói shirt. Đây là ba chuỗi cần đồng bộ, một lỗi tên.

### V3-018 · B · Nhiệm vụ/EN: tiêu đề chuyến chở khách

- Vị trí: `content/dot3q/jobs.json`, `quests[3].title.en` (cấp 5/10 tại [4]/[5] cùng cấu trúc).
- Hiện tại: “Carry a city passenger level 1”.
- Đề xuất: “Passenger ride · level 1”. Cấp 5/10 giữ nguyên số tương ứng.
- Lý do: 10, 30. “Carry a city passenger” ráp từ, có thể gợi bê người; đây là nhãn chuyến xe. Không đổi loại nghề hay cấp.

### V3-019 · B · Nhiệm vụ/EN: xem mẫu dây buộc

- Vị trí: `content/dot3q/daily.json`, `quests[20].steps[0].text.en`; bản sao `dialogues.json`, `dialogues[38].nodes[0].text.en`.
- Hiện tại: “Flatten the cloth tie before reading its knot sample; a twist can hide the drawing.”
- Đề xuất: “Lay the cloth tie flat before looking at the knot diagram. Even a small twist can hide a line.”
- Lý do: 10, 30. “Reading its knot sample” như dịch từng danh từ. Giữ trải dây, xem mẫu buộc và chỗ xoắn che nét vẽ; không nói đã buộc hoặc mở khóa thêm thao tác.

### V3-020 · A · Nhiệm vụ/EN: thiệp ngang tầm mắt

- Vị trí: `daily.json`, `quests[14].steps[0].text.en`; `dialogues.json`, `dialogues[32].nodes[0].text.en`.
- Hiện tại: “Hang the card within easy reach so it opens without pulling the whole tie.”
- Đề xuất: “Hang the card at eye level so passers-by can open it without tugging on the whole bundle of ties.”
- Lý do: 10, 14 + đúng dữ kiện. VI nói ngang tầm mắt và cả bó dây; “whole tie” vừa cứng vừa biến bó dây thành một sợi. Không tự đổi thành bảng/hoa.

### V3-021 · A · Nhiệm vụ/EN: khách muộn mất chỗ ngồi

- Vị trí: `daily.json`, `quests[12].steps[0].text.en`; `dialogues.json`, `dialogues[30].nodes[0].text.en`.
- Hiện tại: “Keep the seat beside the desk and clear of arriving passengers.”
- Đề xuất: “Put the seat beside the desk, leaving room for passengers getting off the train. Late arrivals will have somewhere to rest too.”
- Lý do: 11, 30 + đúng dữ kiện. EN rút mất câu khách muộn có chỗ nghỉ; “clear of arriving passengers” còn dễ nghe như tránh xa hành khách. VI có đủ hai ý ấy.

### V3-022 · B · Truyện phụ/EN: nếp túi giấy

- Vị trí: `content/dot3q/side.json`, `quests[15].steps[0].text.en`.
- Hiện tại: “Ask Thao about the dry paper-bag fold.”
- Đề xuất: “Ask Thao how she folds the paper bag to keep things dry.”
- Lý do: 10, 14. “Dry paper-bag fold” không rõ là nếp gấp khô hay túi giữ đồ khô. Summary đã xác lập mục đích; câu thay dùng đúng mục đích ấy.

### V3-023 · B · Truyện phụ/EN: đọc nếp gấp

- Vị trí: `side.json`, `quests[15].steps[1].text.en`.
- Hiện tại: “Read the pouch fold at the outside public board and keep the entrance clear.”
- Đề xuất: “Read the bag-folding instructions on the public board outside. Keep the entrance clear.”
- Lý do: 10, 30. “Read the pouch fold” thiếu đối tượng đọc; “outside public board” lắp cụm. Giữ bảng bên ngoài và lối vào thông thoáng.

### V3-024 · B · Điện thoại/EN: việc đang chờ

- Vị trí: `js/phone/apps.js`, `taskHint`, nhánh active.
- Hiện tại: “Your task, ${name(active.title,lang)||active.id}, is waiting. Check the notebook for your destination.”
- Đề xuất: “You’re working on ${name(active.title,lang)||active.id}. Check your notebook to see where to go next.”
- Lý do: 10, 30. Nhiệm vụ active được gọi là “is waiting” không thuận trong lời nhắc; hai dấu phẩy bao tên dài làm câu khó đọc. Giữ biểu thức tên/ID và chức năng sổ tay, không tự tuyên bố đã xong.

### V3-025 · B · Mô tả/EN: tán cây thành chỗ đứng

- Vị trí: `js/landmarks.js`, `LANDMARKS` id `museum`, `fact.en`.
- Hiện tại: “💡 There are small details across the facade; the trees offer a useful spot for a wider view.”
- Đề xuất: “💡 To take in the facade and its small details, try looking from beneath the trees.”
- Lý do: 10, 14. “Trees offer a useful spot” mơ hồ và như lời bán điểm ngắm; VI chỉ nói đứng dưới tán để ngắm toàn cảnh. Không thêm vị trí hoặc dữ kiện kiến trúc.

### V3-026 · A · Mô tả/EN: công sở thành mọi tòa nhà

- Vị trí: `landmarks.js`, id `ubnd`, `fact.en` (đối chiếu `fact.vi`: “💡 Khu phố quanh đây có nhiều công sở từ thời Pháp.”).
- Hiện tại: “💡 Several buildings in the surrounding quarter date from the French period.”
- Đề xuất: “💡 Several government office buildings in this quarter date from the French period.”
- Lý do: 14 + đúng dữ kiện. EN bỏ loại công trình, khiến thông tin còn chung chung hơn VI. Không thêm tên cơ quan hay năm.

### V3-027 · C · Nội thất/EN: chỉ dẫn khu vui chơi chưa chuyển ngôn ngữ

- Vị trí: `js/interior/arcade.js`, biến `hint`, nhánh basketball.
- Hiện tại, cả khi giao diện EN: “Chạm để ném, canh khi bóng tới rổ.”
- Đề xuất EN: “Tap to shoot. Time it as the ball reaches the hoop.” VI giữ câu hiện có.
- Lý do: 10 + đúng người đọc. Cần nối lựa chọn ngôn ngữ cho nhánh này; chỉ thay literal bằng EN sẽ làm hỏng VI. Hai nhánh cùng vị trí cũng cần nối, EN tương ứng: “Tap to change lanes and avoid the cones for 5 seconds.”; “Tap to lower the claw.” Giữ 5 giây. Không suy từ thao tác ra tỷ lệ thắng; dòng tỷ lệ trên máy vẫn phải giữ nguyên ý.

### V3-028 · C · Nội thất/EN: dòng tỷ lệ chưa chuyển ngôn ngữ

- Vị trí: `js/interior/arcade.js`, `odds.textContent`.
- Hiện tại: “Quà ngẫu nhiên theo tỷ lệ ghi trên máy; thao tác không làm đổi tỷ lệ.”
- Đề xuất EN: “Prizes are random, with the odds shown on the machine. Your timing does not change the odds.” VI giữ nguyên.
- Lý do: 10, 30 + đúng dữ kiện. Đây là thông tin cần hiểu để chơi, đang chỉ có VI. Bản EN phải giữ cả tính ngẫu nhiên, nơi xem tỷ lệ và thao tác không đổi tỷ lệ. Cần nối ngôn ngữ.

### V3-029 · C · Điện thoại/EN: thông báo gọi xe

- Vị trí: `js/phone/moto.js`, `callNearbyMoto`, `ctx.notify.title` khi result.ok.
- Hiện tại: “Đã gọi xe máy tới gần bạn” ở cả hai ngôn ngữ.
- Đề xuất EN: “A motorbike has been called to your location.” VI giữ hiện có.
- Lý do: 10 + đúng người đọc. Chữ thông báo chưa đi qua bộ chọn ngôn ngữ. Không dùng “has arrived” vì code chỉ báo gọi thành công. Nhánh lỗi fallback “Không thể gọi xe lúc này.” cũng cần EN “Could not call a motorbike right now.”; không tự dịch chuỗi reason động bằng cách đoán mã.

## Kiểm lại và điều nên giữ

Có **29 mục**, bao gồm ba mục C về nối ngôn ngữ. Ngay khi bỏ toàn bộ mục C, các bio hoặc những đề xuất thiên về nhịp, vẫn còn hơn 10 chuỗi đáng sửa. Không cộng bản sao và ba cấp nghề thành những phát hiện độc lập. V3-003–009 là bảy vị trí chào kết thực tế trong bảy cảnh khác nhau, được ghi riêng để người sửa không lại thay bằng cùng một câu hẹn khác.

Các vấn đề vòng 2 đã sửa tốt: summary cảnh mang mẫu cúc không còn chép cảnh chụp áo; lời ngoài ca rõ; các đáp nhận cúc/chỉ/cốc/nước/dây đúng việc hơn; EN ngư dân/quét phố không tự gắn giờ; cảng không còn cho container “làm việc”. Không mang lại 39 mục cũ chỉ để giữ kết luận vòng trước.

Giữ các chi tiết có giọng: bác Nghiêm dùng bút chì vì còn tẩy được; Thảo đùa bó hoa sắp to bằng chị; chú Lộc nhận đoán trượt; người chơi cờ xếp xong vẫn chưa chọn được quân. Không cần thêm hài ở cuối mọi nhiệm vụ. Cốc mẻ/cốc nguyên, trang 5/6, ba chiếc cốc/ba màu, ngoài ca và thời lượng là thông tin, không phải đối lập/bộ ba cần xóa.

Giữ các nhãn cấp/thưởng và lời điều kiện lặp cần thiết. Chuỗi ngày vẫn nhiều “xem mẫu”, nhưng đó còn là thao tác thật; không biến nhiệm vụ đọc mẫu thành sửa vật, nấu hoặc giao hàng mới để tạo văn sống động giả. Lời “Chuyện này bắt đầu từ đâu?” giữ được khi thực sự xin kể thêm. Không bắt tất cả người Hải Phòng nói gắt, pha N/L hay dùng nhể/nhá. Không phát hiện đủ căn cứ để đề nghị thêm tiếng lóng.

Giới hạn ánh xạ STORY_ROLES vẫn như vòng trước: Thảo dùng nhóm hoa tươi, Trực nhóm sách cũ, Mận nhóm hướng dẫn viên. Đây là rủi ro giọng đã ghi nhận, không tính thành lỗi mới hay sửa cả nghề để chữa riêng nhân vật. Muốn quyết định câu nào thực sự chen vào cảnh cần đối chiếu lựa chọn runtime; lượt này không mở trình duyệt.

Các chuỗi nội thất còn nhiều nhãn chỉ có VI (hàng hóa, tầng, nút vào quán), và registry còn chữ VI trong EN. Ba mục C chỉ rõ ví dụ có phương án và không giả vờ sửa văn là đủ chữa cách chọn ngôn ngữ. Khi triển khai cần rà đồng bộ các nhãn cùng màn; không thay toàn bộ tên địa danh Việt bằng tên dịch. Tên địa danh được giữ nguyên có chủ ý không bị tính là thiếu bản EN.

Đã rà tiêu chí 01–30 ở mức phù hợp từng loại chữ. Lỗi nổi bật: 07, 10, 14, 25, 27, 30 cùng đúng lượt/dữ kiện. Không ép ghi phát hiện ở 09/17/22/23 hay loại mọi emoji của UI, lời chào thư, dấu ngang trong tên/tuyến. Mỗi câu đề xuất đã đọc lại theo vai và kiểm tên, số, nơi đến, phủ định, trạng thái và người làm; không thêm thưởng, lịch sử, thương hiệu hay điều kiện nhiệm vụ.

Không chạy test vì chỉ soát chữ và chỉ ghi báo cáo; không chứng nhận khung hẹp/chữ lớn, bản thu tiếng nói hay thư vận hành ngoài repo. Ưu tiên sửa A → bio/lời đáp → cụm dịch → nối EN, rồi đọc lại nguyên chuỗi thay vì chỉ duyệt từng câu rời.

KẾT LUẬN: CẦN SỬA


## Đã sửa

W-FIX-3, ngày 26/10/2026, nhánh `d-writing`, so với `5c0329d0`.

- Đã sửa đủ V3-001–029. V3-001–009 sửa đúng người đi hỏi, lời nhận bản chép và bảy lời kết theo việc vừa nhận. V3-010–012 viết lại bio theo hành vi; V3-013–016 sửa câu nghề/xã giao EN, giữ điều kiện giờ khuya. V3-017–023 đồng bộ tên áo, ba cấp chuyến xe, các bản sao daily/thoại và hướng dẫn túi giấy; giữ đủ chỗ nghỉ cho khách muộn, ngang tầm mắt và cả bó dây. V3-024–026 sửa lời nhắc active và hai fact EN.
- V3-027–029 nối chọn VI/EN cho ba hướng dẫn arcade, dòng xác suất, thông báo gọi xe thành công và fallback. Dòng xác suất dùng “Your actions do not change the odds” để giữ nghĩa mọi thao tác. Giữ nguyên reason động, không đoán mã lỗi; không đổi xác suất, thời lượng 5 giây hay cách tính lượt.
- Rà thêm bio Thảo/Trực cùng kiểu lý lịch rút gọn; viết lại cả VI/EN. Rà cùng màn arcade: thêm EN cho nhãn canvas và nút đóng. Rà registry: thêm EN cho lời mời đi phố, hôm nay, badge thông báo, nhãn mở/cất/lùi điện thoại, ứng dụng nhanh, Trò chuyện/Góp ý và Solo/Online. Giữ tên riêng.
- Áp dụng trực tiếp bốn bước Humanizer 3.1.0 nguyên bản: đánh dấu, soạn lại, đọc lại theo vai và kiểm dữ kiện, chốt bản cuối. Rà lại đối lập, câu chốt, bộ ba, dấu ngang và nhãn; không ép tiếng lóng hoặc bỏ danh sách thật. Đối chiếu HUMANIZE_VI và VOICES. Không chạy script vendor.
- Giữ khóa, ID, biến và biểu thức tên/ID active, thưởng, điều kiện, nhập môn/Linh. Lint mở rộng bio NPC và kiểm riêng template active trước khi so logic bất biến. Các nhánh mới chỉ chọn chữ theo ngôn ngữ; diff riêng xác nhận các hằng số runtime giữ nguyên. Thêm năm cặp trước→sau vào SAMPLES.md và ghi kỹ thuật ở KNOWLEDGE §10.

| Kiểm | Kết quả |
|---|---|
| `node tools/qa/writing_content.mjs --base 5c0329d0` | Đạt: 50 chuỗi đổi trong phạm vi lint, dài nhất 194/280; NFC, Unicode, biến, VI/EN, hook N4, dữ liệu ngoài chữ và nhập môn. |
| Lint bổ sung arcade/moto/registry | Đạt: 25 literal mới, tối đa 91/280; NFC/Unicode. HTML shell được kiểm cú pháp; không tính cả HTML là một dòng chữ UI. |
| `node tools/check_i18n.mjs` | Đạt: khóa, chữ, Unicode, placeholder. |
| `node tools/qa/dot3q_content.mjs` | Đạt: 143 nhiệm vụ, 14 bước, 48 hội thoại, 11 NPC, 14 dấu. |
| DOM giả, không trình duyệt | Đạt: sáu biến thể arcade VI/EN, hướng dẫn 5 giây, dòng tỷ lệ, đóng chưa tính lượt; gọi xe VI/EN thành công/fallback và giữ nguyên reason động. |
| `node --check` arcade, moto, apps, registry; `git diff --check` | Đạt. |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/*.test.mjs` | 438 bài: **436 đạt, 1 lỗi, 1 bỏ qua**. |
| Pages + wave7, `ESBUILD_WORKER_THREADS=0` | 80 bài: **79 đạt, 1 bỏ qua, 0 lỗi**; dựng kiểm thử cục bộ, không phát hành. |

Lỗi mạng duy nhất: `traffic16_sim.test.mjs`, “actual central road network, ten minutes at 20 Hz: no wrong-way or ghost recovery”, có 40 xe không tiến đủ 1 m trong hơn 150 giây. Cùng lỗi đã ghi ở W-FIX-2; các tệp triển khai giao thông và bài kiểm không đổi so với `5c0329d0`. Roadprobe đạt trong lượt toàn mạng này. Không kết luận toàn bộ mạng đã xanh.

Bằng chứng ngoài worktree: `C:/Users/Admin/hp-world-work/phaseD/writing/w-fix-3-net.log`, `w-fix-3-pages-wave7.log`, `w-fix-3-changes.json`. Báo cáo bàn giao và bản lưu `phaseD/writing/W_REVIEW_3.md` trong commit có cùng nội dung. Chưa kiểm khung hiển thị thực tế hoặc âm thanh; độ dài là kiểm tĩnh. Không mở trình duyệt, không tạo tác tử con, không push/phát hành.
