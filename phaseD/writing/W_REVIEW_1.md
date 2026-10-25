# W-REVIEW-1 · Soát giọng văn vòng 1

Ngày 26/10/2026. Worktree `C:/Users/Admin/hp-world-work/phaseD/d-writing`, nhánh `d-writing`. Chỉ soát chữ; không sửa nguồn nội dung, không commit, không mở trình duyệt, không chạy script vendor, không tạo tác tử con. Chỉ ghi báo cáo này ở thư mục bàn giao ngoài worktree.

## Căn cứ và cách soát

Đọc trực tiếp nguyên bản `C:/Users/Admin/hp-world-work/vendor/humanizer/SKILL.md` (3.1.0), `HUMANIZE_VI.md`, `WRITE_A.md`, `VOICES.md`, báo cáo WRITE_A và mẫu thư; đối chiếu sổ giọng Hải Phòng/tiếng lóng và quy tắc CLAUDE/KNOWLEDGE liên quan nội dung. Không thấy W_REVIEW trước lượt này tại thư mục bàn giao hoặc worktree.

Nguyên bản có **26 mẫu**, không phải 30; HUMANIZE_VI bổ sung 27–30. Áp dụng trực tiếp đủ quy trình gốc: đọc và đánh dấu ở cả câu lẫn chuỗi cảnh; soạn câu thay; đọc lại thành tiếng trong đầu theo vai; đối chiếu dữ kiện và rà lại đối lập, câu chốt, bộ ba, gạch ngang, nhãn. Các câu đề xuất dưới đây là kết quả sau lượt đọc lại, chưa ghi vào nguồn. Mẫu yếu đứng riêng không bị coi là lỗi. Số mẫu dẫn theo HUMANIZE_VI, kèm tiêu chí giọng/đúng lượt khi cần.

Đây là đánh giá biên tập từ chữ và ngữ cảnh mã, không phải xác nhận ngữ điệu của người bản địa hay kiểm tràn khung bằng ảnh. Không nghe/thu âm, không sửa phụ đề đã thu. Nội dung thư/tin do người chơi hoặc quản trị viên lưu ngoài repo không có để soát; chỉ đánh giá UI và bốn mẫu thư, không suy diễn thành thư đang vận hành.

## Phạm vi

| Nhóm | Nguồn đã rà |
|---|---|
| Truyện | main.json: 18 cảnh chương 1–6; side.json: đủ 19 truyện phụ; dialogues.json: 48 hội thoại, các lượt/lựa chọn VI/EN; UI story3 và sổ nhiệm vụ. Linh/nhập môn mới ngoài danh sách đề nghị sửa. |
| Nhiệm vụ | daily 30, weekly 8, season 6, jobs 24, collections 38; cả nhánh thay thế, thời lượng, thành tựu/danh hiệu và quà ghé phố. Không coi việc lặp điều kiện bắt buộc là lỗi văn. |
| NPC | npcs.json; js/npcs.js; npc_talk_data.js: 40 nghề, 6 vai đời thường, 28 câu chung, 2 biến thể trẻ; content/npc4/dialogue.json và expand.json; hook tương ứng trong voice_manifest. Phân biệt chữ runtime và hook QA/chưa thu. |
| Điện thoại/hoạt động | phone/apps.js, messages.js; life.js, life2.js và shared/life*.js: hỏi việc, trạng thái gọi, thư/quà, cà phê, cờ tướng, thể dục, đá cầu, câu cá, diều, chụp ảnh. |
| Mô tả/đồ | landmarks.js: 27 mô tả + 27 ghi chú; passport: 14 ID dùng tên địa danh; shared/quan.js: 8 món; cá/diều/khung ảnh, nhãn đồ/xe trong shared economy/interior và i18n. Schema chỉ có nhãn thì không đòi thêm mô tả chưa được dùng. |
| Hội/thư | club_app.js và shared/club.js: lỗi, hoạt động, manh mối, đồ và bảng tin; MAIL_TEMPLATES: 4 mẫu chưa gửi. Chat do người dùng nhập không phải lời biên soạn để thay. |

## Điểm tự nhiên hiện tại

Chấm nguồn hiện tại, chưa tính đề xuất. 8 là mức dùng được, còn lỗi cục bộ; dưới 8 cần lượt sửa. EN chấm riêng xuyên các nhóm.

| Nhóm | Điểm /10 | Căn cứ |
|---|---:|---|
| Truyện | 6,8 | Chương 1–3 có chi tiết và giọng khá rõ. Chương 4–6 lặp summary/lựa chọn/nhắc ngoài ca; xưng hô đứt, một số đoạn giảng hộ ẩn ý. |
| Nhiệm vụ | 7,3 | Mục tiêu phần lớn rõ; còn “chuyến việc”, nhãn NPC và câu chốt lặp cả tuyến tuần. |
| NPC | 7,6 | Nhiều chất liệu nghề tốt; lời dùng chung kéo các vai về mình–bạn, có tổ hợp gượng. Không cần thêm tiếng địa phương để bù. |
| Điện thoại | 8,0 | UI khá gọn. Nguồn không có kịch bản gọi riêng từng NPC, không chấm như đã có thoại cuộc gọi; vài trạng thái còn nói theo quá trình hỗ trợ máy chủ. |
| Mô tả | 8,0 | Địa danh/món ăn dễ đọc; vài chỗ lặp ý, mơ hồ hoặc gắn sai hành động. Đây là điểm giọng, không xác thực lại lịch sử. |
| EN | 6,8 | Có câu giữ nét hài, nhưng còn từ ghép dịch cứng, mất phủ định, đổi hành động, lệch màu/giờ và tên địa danh thiếu dấu. |

Bổ sung: hoạt động đời thường 7,8; Hội 7,6; mẫu thư/quà 8,0.

## Phát hiện và câu đề xuất

Chỉ số JSON bắt đầu từ 0. Vị trí dùng khóa cấu trúc hoặc ID runtime; tệp JS kèm dòng đầu xuất hiện. Cùng lời ở hook/bản sao phải sửa đồng bộ sau này; không đổi ID, nhánh, biến, thưởng hoặc điều kiện.

### R001 · Truyện

- **Tệp / khóa:** `content/dot3q/dialogues.json` → `dialogues[2].nodes[0].options[2].text.vi`.
- **Hiện tại:** Chị ơi, mình hỏi thêm chút nhé.
- **Đề xuất:** Chị ơi, cho cháu hỏi thêm chút nhé.
- **Lý do:** 30 + Giọng nhân vật: mình/cháu đổi trong cùng cảnh với Thảo, không có lý do đổi quan hệ.

### R002 · Truyện

- **Tệp / khóa:** `content/dot3q/dialogues.json` → `dialogues[2].nodes[4].options[0].text.vi`.
- **Hiện tại:** Để mình xem rồi quay lại nhé.
- **Đề xuất:** Để cháu xem rồi quay lại nhé.
- **Lý do:** 30 + Giọng nhân vật: đồng bộ với cháu ở các lượt liền kề.

### R003 · Truyện

- **Tệp / khóa:** `content/dot3q/dialogues.json` → `dialogues[9].nodes[1].options[0].text.vi`.
- **Hiện tại:** Cái cúc còn chỉ vàng à bác?
- **Đề xuất:** Cái cúc còn chỉ vàng à cô?
- **Lý do:** 30 + Giọng nhân vật: người đang nói là cô Mận, không phải bác Nghiêm.

### R004 · Truyện

- **Tệp / khóa:** `content/dot3q/dialogues.json` → `dialogues[9].nodes[4].text.vi`.
- **Hiện tại:** Mẫu ở bảng tin bên ngoài Đình Hàng Kênh. Cô có lời nhắn sẵn nếu bạn ghé lúc ngoài ca.
- **Đề xuất:** Mẫu ở bảng tin bên ngoài Đình Hàng Kênh. Ngoài giờ cô trực, cháu cứ đọc lời nhắn để sẵn nhé.
- **Lý do:** 27, 30: “ghé lúc ngoài ca” cứng và đổi cô–cháu sang bạn.

### R005 · Truyện

- **Tệp / khóa:** `content/dot3q/dialogues.json` → `dialogues[10].nodes[4].text.vi`.
- **Hiện tại:** Mẫu ở bảng tin bên ngoài Đình Hàng Kênh. Bác có lời nhắn sẵn nếu bạn ghé lúc ngoài ca.
- **Đề xuất:** Mẫu ở bảng tin bên ngoài Đình Hàng Kênh. Ngoài giờ bác có mặt, cháu cứ đọc lời nhắn để sẵn nhé.
- **Lý do:** 07, 27, 30: cùng khuôn lời Mận; giữ bác–cháu, nói rõ ngoài ca của ai.

### R006 · Truyện

- **Tệp / khóa:** `content/dot3q/dialogues.json` → `dialogues[11].nodes[4].text.vi`.
- **Hiện tại:** Mẫu ở bảng tin bên ngoài Đình Hàng Kênh. Bác có lời nhắn sẵn nếu bạn ghé lúc ngoài ca.
- **Đề xuất:** Cháu xem mẫu ở bảng tin bên ngoài Đình Hàng Kênh nhé. Bác có để lời nhắn, ghé lúc bác vắng vẫn đọc được.
- **Lý do:** 07, 30: lặp nguyên cảnh trước; giữ lối tiếp tục ngoài giờ và bác–cháu.

### R007 · Truyện

- **Tệp / khóa:** `content/dot3q/dialogues.json` → `dialogues[15].nodes[4].text.vi`.
- **Hiện tại:** Thiệp ở bảng tin ga nhé. Chị nghỉ ca thì bạn đọc lời nhắn để sẵn, không phải đợi.
- **Đề xuất:** Thiệp ở bảng tin ga nhé. Chị nghỉ ca thì cháu cứ đọc lời nhắn, không phải đợi.
- **Lý do:** 07, 30 + Giọng nhân vật: ba cảnh cùng khuôn; Thảo đã gọi cháu ở chương 1 nhưng ở đây chuyển sang bạn.

### R008 · Truyện

- **Tệp / khóa:** `content/dot3q/dialogues.json` → `dialogues[16].nodes[4].text.vi`.
- **Hiện tại:** Thiệp ở bảng tin ga nhé. Chị nghỉ ca thì bạn đọc lời nhắn để sẵn, không phải đợi.
- **Đề xuất:** Thiệp chị gửi ở bảng tin ga. Nếu chị nghỉ ca, cháu đọc lời nhắn để sẵn nhé.
- **Lý do:** 07, 30 + Giọng nhân vật: ba cảnh cùng khuôn; Thảo đã gọi cháu ở chương 1 nhưng ở đây chuyển sang bạn.

### R009 · Truyện

- **Tệp / khóa:** `content/dot3q/dialogues.json` → `dialogues[17].nodes[4].text.vi`.
- **Hiện tại:** Thiệp ở bảng tin ga nhé. Chị nghỉ ca thì bạn đọc lời nhắn để sẵn, không phải đợi.
- **Đề xuất:** Cháu xem thiệp ở bảng tin ga nhé. Chị có để lời nhắn, nghỉ ca vẫn xem được.
- **Lý do:** 07, 30 + Giọng nhân vật: ba cảnh cùng khuôn; Thảo đã gọi cháu ở chương 1 nhưng ở đây chuyển sang bạn.

### R010 · Truyện

- **Tệp / khóa:** `content/dot3q/main.json` → `quests[12].summary.vi`.
- **Hiện tại:** Tam Bạc · Chiếc cốc quay vào trong. Theo nét đèn trong cuốn sổ.
- **Đề xuất:** Tam Bạc · Yến giữ chiếc cốc mẻ để chặn giấy. Hình quai cốc trên trang 10 khiến bạn ấy muốn xem lại cách xếp khay.
- **Lý do:** 24, 07: nhắc nguyên tên cảnh rồi cùng chốt “Theo nét đèn trong cuốn sổ”; thay bằng việc riêng đã có trong hội thoại.

### R011 · Truyện

- **Tệp / khóa:** `content/dot3q/main.json` → `quests[13].summary.vi`.
- **Hiện tại:** Tam Bạc · Một chỗ khô trên bàn. Theo nét đèn trong cuốn sổ.
- **Đề xuất:** Tam Bạc · Một góc giấy bị ướt. Yến nhờ bạn đọc dòng cuối trước khi quyết định có chép sang tờ mới không.
- **Lý do:** 24, 07: nhắc nguyên tên cảnh rồi cùng chốt “Theo nét đèn trong cuốn sổ”; thay bằng việc riêng đã có trong hội thoại.

### R012 · Truyện

- **Tệp / khóa:** `content/dot3q/main.json` → `quests[14].summary.vi`.
- **Hiện tại:** Tam Bạc · Cốc không cần thành bộ. Theo nét đèn trong cuốn sổ.
- **Đề xuất:** Tam Bạc · Yến mượn ba chiếc cốc để vẽ trang 11. Tô cùng màu thì gọn, nhưng đến lúc trả lại khó nhận ra cốc của ai.
- **Lý do:** 24, 07: nhắc nguyên tên cảnh rồi cùng chốt “Theo nét đèn trong cuốn sổ”; thay bằng việc riêng đã có trong hội thoại.

### R013 · Truyện

- **Tệp / khóa:** `content/dot3q/main.json` → `quests[15].summary.vi`.
- **Hiện tại:** Cầu Đất · Dây buộc còn thừa. Theo nét đèn trong cuốn sổ.
- **Đề xuất:** Cầu Đất · Thảo giữ lại đoạn dây ngắn ở trang 12. Tấm thiệp nhỏ đang cần một sợi buộc không che chữ.
- **Lý do:** 24, 07: nhắc nguyên tên cảnh rồi cùng chốt “Theo nét đèn trong cuốn sổ”; thay bằng việc riêng đã có trong hội thoại.

### R014 · Truyện

- **Tệp / khóa:** `content/dot3q/main.json` → `quests[16].summary.vi`.
- **Hiện tại:** Cầu Đất · Tờ thiệp để trống tên. Theo nét đèn trong cuốn sổ.
- **Đề xuất:** Cầu Đất · Thảo định hỏi tên người gửi tấm thiệp. Mặt trong còn một lời nhắn chưa đọc.
- **Lý do:** 24, 07: nhắc nguyên tên cảnh rồi cùng chốt “Theo nét đèn trong cuốn sổ”; thay bằng việc riêng đã có trong hội thoại.

### R015 · Truyện

- **Tệp / khóa:** `content/dot3q/main.json` → `quests[17].summary.vi`.
- **Hiện tại:** Cầu Đất · Đèn ở trang cuối. Theo nét đèn trong cuốn sổ.
- **Đề xuất:** Cầu Đất · Trang cuối vẫn hở một nét đèn. Thảo định nối lại, nhưng còn lời nhắn trên tấm thiệp ở ga.
- **Lý do:** 24, 07: nhắc nguyên tên cảnh rồi cùng chốt “Theo nét đèn trong cuốn sổ”; thay bằng việc riêng đã có trong hội thoại.

### R016 · Truyện

- **Tệp / khóa:** `content/dot3q/main.json` → `quests[11].summary.vi`.
- **Hiện tại:** Hàng Kênh · Bác Trực giữ hộ tập sổ bác Nghiêm gửi, nhờ bạn mang mẫu cúc tới bảng Đình Hàng Kênh.
- **Đề xuất:** Hàng Kênh · Bác Nghiêm nhờ chụp chiếc cúc áo. Bác Trực đang phân vân có nên đưa cả đường vá vào ảnh.
- **Lý do:** 07, 26: chép summary cảnh 4.2 dù cảnh này xoay quanh ảnh cúc và đường vá.

### R017 · Truyện

- **Tệp / khóa:** `content/dot3q/main.json` → `quests[3].steps[2].text.vi`.
- **Hiện tại:** Ghé bảng Chợ Sắt lấy sơ đồ chỗ ngồi bác Lộc nhờ giữ. Mang về so với hình ghế trong sổ; giữ lối chợ thông thoáng.
- **Đề xuất:** Ghé bảng Chợ Sắt lấy sơ đồ chỗ ngồi chú Lộc nhờ giữ. Mang về so với hình ghế trong sổ; giữ lối chợ thông thoáng.
- **Lý do:** 30 + Giọng nhân vật: cùng nhiệm vụ đổi chú Lộc thành bác Lộc.

### R018 · Truyện

- **Tệp / khóa:** `content/dot3q/dialogues.json` → `dialogues[6].nodes[6].options[0].text.vi`.
- **Hiện tại:** Vậy người giúp cũng có lúc cần được giúp.
- **Đề xuất:** Hai trang kể cùng một người à bác?
- **Lý do:** 02, 15: người chơi rút bài học ngay sau cảnh đã thể hiện người giúp cũng cần giúp; hỏi về hai trang tự nhiên hơn.

### R019 · Truyện

- **Tệp / khóa:** `content/dot3q/dialogues.json` → `dialogues[6].nodes[8].text.vi`.
- **Hiện tại:** Bác ghép liền hai trang, để người đọc thấy người giúp cũng có lúc lúng túng.
- **Đề xuất:** Bác ghép liền hai trang nhé, cả đoạn che mưa lẫn đoạn hỏi đường.
- **Lý do:** 15, 02: “để người đọc thấy…” giải thích hộ dụng ý; bác Trực nên nói việc đang làm.

### R020 · Truyện

- **Tệp / khóa:** `content/dot3q/dialogues.json` → `dialogues[4].nodes[10].text.vi`.
- **Hiện tại:** Kẹp vẫn dùng được. Bác lau nó, cháu khỏi tìm cái mới. Đồ cũ còn việc của nó.
- **Đề xuất:** Kẹp vẫn dùng được. Bác lau nó, cháu khỏi tìm cái mới.
- **Lý do:** 02, 03: “Đồ cũ còn việc của nó” thêm chốt triết lý sau hành động đã đủ rõ.

### R021 · Truyện

- **Tệp / khóa:** `content/dot3q/dialogues.json` → `dialogues[15].nodes[8].text.vi`.
- **Hiện tại:** Chị gói riêng mấy đoạn ngắn, kẹp túi vào sổ nhé. Cứ tưởng thừa, hóa ra thiếu đúng nó.
- **Đề xuất:** Chị gói riêng mấy đoạn ngắn, kẹp túi vào sổ nhé.
- **Lý do:** 02: “Cứ tưởng thừa…” nhắc phát hiện ở node 5, chốt cảnh hai lần.

### R022 · Truyện

- **Tệp / khóa:** `content/dot3q/dialogues.json` → `dialogues[9].nodes[7].options[0].text.vi`.
- **Hiện tại:** Mình chừa một dòng trống.
- **Đề xuất:** Vâng, bác ghi thêm giúp cháu nhé.
- **Lý do:** 26, 30: bác vừa dán nhãn túi cúc; đáp “Mình chừa một dòng trống” không đúng việc.

### R023 · Truyện

- **Tệp / khóa:** `content/dot3q/dialogues.json` → `dialogues[15].nodes[7].options[0].text.vi`.
- **Hiện tại:** Mình chừa một dòng trống.
- **Đề xuất:** Chị ghi vậy lần sau dễ tìm hơn đấy.
- **Lý do:** 26, 30: NPC đang ghi túi dây, không phải chừa trang sổ; lựa chọn lặp từ cảnh khác.

### R024 · Truyện

- **Tệp / khóa:** `content/dot3q/side.json` → `quests[10].steps[2].text.vi`.
- **Hiện tại:** Trả mẫu cho bác Trực ở bàn tin, giữ nguyên nếp gấp. Gói gọn rồi, khỏi cân thêm chuyện gì.
- **Đề xuất:** Trả mẫu cho bác Trực ở bàn tin, giữ nguyên nếp gấp.
- **Lý do:** 02, 03: “khỏi cân thêm chuyện gì” chơi chữ gượng sau việc gói hàng.

### R025 · Truyện

- **Tệp / khóa:** `content/dot3q/side.json` → `quests[9].steps[2].text.vi`.
- **Hiện tại:** Mang mẫu về Yến ở bàn tin, giữ nguyên nếp giấy. Lời mời ngồi nghỉ cũng cần để chỗ dễ thấy.
- **Đề xuất:** Mang mẫu về Yến ở bàn tin, giữ nguyên nếp giấy.
- **Lý do:** 02, 15: câu cuối diễn giải lại dụng ý lời mời ngồi nghỉ thay vì để cảnh tự gợi.

### R026 · Nhiệm vụ

- **Tệp / khóa:** `content/dot3q/daily.json` → `quests[0].summary.vi`.
- **Hiện tại:** Khách mới tới ga đang dễ đi vòng. Xem giúp mũi tên trên mẫu nhé. Xem mẫu hoặc hỏi bàn tin; dưới 8 phút, không cần mua đồ.
- **Đề xuất:** Khách mới tới ga hay đi vòng. Xem giúp mũi tên trên mẫu nhé. Xem mẫu hoặc hỏi bàn tin; dưới 8 phút, không cần mua đồ.
- **Lý do:** 10, 30: “đang dễ đi vòng” ghép trạng thái gượng; giữ đủ cách làm, thời lượng, điều kiện miễn mua.

### R027 · Nhiệm vụ

- **Tệp / khóa:** `content/dot3q/daily.json` → `quests[5].steps[0].text.vi`.
- **Hiện tại:** Chừa phần cửa cho người qua. Mẫu góc ảnh đẹp mà vẫn thấy được lối đi là được.
- **Đề xuất:** Góc ảnh cần thấy rõ lối đi. Chừa cửa cho người qua nhé.
- **Lý do:** 10, 30: “Mẫu góc ảnh đẹp mà… là được” vòng; vẫn là đọc/xem mẫu, không thêm bước chụp bắt buộc.

### R028 · Nhiệm vụ

- **Tệp / khóa:** `content/dot3q/daily.json` → `quests[10].steps[0].text.vi`.
- **Hiện tại:** Cuộn xanh để cạnh mẫu xanh, cuộn vàng để cạnh mẫu vàng. Thế là khỏi tháo cả hộp ra tìm.
- **Đề xuất:** Cuộn xanh để cạnh mẫu xanh, cuộn vàng để cạnh mẫu vàng. Thế là khỏi đổ cả hộp ra tìm.
- **Lý do:** 10: hộp chỉ được đổ/lục ra; “tháo cả hộp” gợi tháo cấu kiện.

### R029 · Nhiệm vụ

- **Tệp / khóa:** `content/dot3q/jobs.json` → `quests[18].summary.vi`.
- **Hiện tại:** Có chuyến việc ven bến cần người nhận. Các điểm hẹn đều ở nơi công cộng. Việc cấp 1.
- **Đề xuất:** Có việc giữ bến sạch đang chờ người nhận. Các điểm hẹn đều ở nơi công cộng. Việc cấp 1.
- **Lý do:** 12, 27: “chuyến việc ven bến” chung chung, không giống lời giao việc; tên đã xác nhận việc giữ bến sạch.

### R030 · Nhiệm vụ

- **Tệp / khóa:** `content/dot3q/jobs.json` → `quests[18].steps[0].text.vi`.
- **Hiện tại:** Hỏi người điều phối về chuyến việc ven bến.
- **Đề xuất:** Hỏi người điều phối về việc giữ bến sạch.
- **Lý do:** 12, 27: bỏ tổ hợp “chuyến việc”, nói đúng việc trong tên.

### R031 · Nhiệm vụ

- **Tệp / khóa:** `content/dot3q/jobs.json` → `quests[19].summary.vi`.
- **Hiện tại:** Có chuyến việc ven bến cần người nhận. Các điểm hẹn đều ở nơi công cộng. Việc cấp 5.
- **Đề xuất:** Có việc giữ bến sạch đang chờ người nhận. Các điểm hẹn đều ở nơi công cộng. Việc cấp 5.
- **Lý do:** 12, 27: “chuyến việc ven bến” chung chung, không giống lời giao việc; tên đã xác nhận việc giữ bến sạch.

### R032 · Nhiệm vụ

- **Tệp / khóa:** `content/dot3q/jobs.json` → `quests[19].steps[0].text.vi`.
- **Hiện tại:** Hỏi người điều phối về chuyến việc ven bến.
- **Đề xuất:** Hỏi người điều phối về việc giữ bến sạch.
- **Lý do:** 12, 27: bỏ tổ hợp “chuyến việc”, nói đúng việc trong tên.

### R033 · Nhiệm vụ

- **Tệp / khóa:** `content/dot3q/jobs.json` → `quests[20].summary.vi`.
- **Hiện tại:** Có chuyến việc ven bến cần người nhận. Các điểm hẹn đều ở nơi công cộng. Việc cấp 10.
- **Đề xuất:** Có việc giữ bến sạch đang chờ người nhận. Các điểm hẹn đều ở nơi công cộng. Việc cấp 10.
- **Lý do:** 12, 27: “chuyến việc ven bến” chung chung, không giống lời giao việc; tên đã xác nhận việc giữ bến sạch.

### R034 · Nhiệm vụ

- **Tệp / khóa:** `content/dot3q/jobs.json` → `quests[20].steps[0].text.vi`.
- **Hiện tại:** Hỏi người điều phối về chuyến việc ven bến.
- **Đề xuất:** Hỏi người điều phối về việc giữ bến sạch.
- **Lý do:** 12, 27: bỏ tổ hợp “chuyến việc”, nói đúng việc trong tên.

### R035 · Nhiệm vụ

- **Tệp / khóa:** `content/dot3q/jobs.json` → `quests[3].title.vi`.
- **Hiện tại:** Đưa khách NPC cấp 1
- **Đề xuất:** Chở khách trong phố cấp 1
- **Lý do:** 25: NPC là nhãn xây dựng nhân vật lọt vào tên việc đời thường; giữ cấp và khác biệt với giao hàng.

### R036 · Nhiệm vụ

- **Tệp / khóa:** `content/dot3q/jobs.json` → `quests[4].title.vi`.
- **Hiện tại:** Đưa khách NPC cấp 5
- **Đề xuất:** Chở khách trong phố cấp 5
- **Lý do:** 25: NPC là nhãn xây dựng nhân vật lọt vào tên việc đời thường; giữ cấp và khác biệt với giao hàng.

### R037 · Nhiệm vụ

- **Tệp / khóa:** `content/dot3q/jobs.json` → `quests[5].title.vi`.
- **Hiện tại:** Đưa khách NPC cấp 10
- **Đề xuất:** Chở khách trong phố cấp 10
- **Lý do:** 25: NPC là nhãn xây dựng nhân vật lọt vào tên việc đời thường; giữ cấp và khác biệt với giao hàng.

### R038 · Nhiệm vụ

- **Tệp / khóa:** `content/dot3q/weekly.json` → `quests[0].steps[2].text.vi`.
- **Hiện tại:** Quay lại bàn tin kể mẫu nào dễ dùng hơn. Một chỗ nhỏ cũng đáng sửa.
- **Đề xuất:** Quay lại bàn tin kể mẫu nào dễ dùng hơn.
- **Lý do:** 02: “Một chỗ nhỏ cũng đáng sửa” lặp cả tám tuyến, nhấn bài học thay vì kết việc.

### R039 · Nhiệm vụ

- **Tệp / khóa:** `content/dot3q/weekly.json` → `quests[1].steps[2].text.vi`.
- **Hiện tại:** Quay lại bàn tin kể mẫu nào dễ dùng hơn. Một chỗ nhỏ cũng đáng sửa.
- **Đề xuất:** Quay lại bàn tin kể mẫu nào dễ dùng hơn.
- **Lý do:** 02: “Một chỗ nhỏ cũng đáng sửa” lặp cả tám tuyến, nhấn bài học thay vì kết việc.

### R040 · Nhiệm vụ

- **Tệp / khóa:** `content/dot3q/weekly.json` → `quests[2].steps[2].text.vi`.
- **Hiện tại:** Quay lại bàn tin kể mẫu nào dễ dùng hơn. Một chỗ nhỏ cũng đáng sửa.
- **Đề xuất:** Quay lại bàn tin kể mẫu nào dễ dùng hơn.
- **Lý do:** 02: “Một chỗ nhỏ cũng đáng sửa” lặp cả tám tuyến, nhấn bài học thay vì kết việc.

### R041 · Nhiệm vụ

- **Tệp / khóa:** `content/dot3q/weekly.json` → `quests[3].steps[2].text.vi`.
- **Hiện tại:** Quay lại bàn tin kể mẫu nào dễ dùng hơn. Một chỗ nhỏ cũng đáng sửa.
- **Đề xuất:** Quay lại bàn tin kể mẫu nào dễ dùng hơn.
- **Lý do:** 02: “Một chỗ nhỏ cũng đáng sửa” lặp cả tám tuyến, nhấn bài học thay vì kết việc.

### R042 · Nhiệm vụ

- **Tệp / khóa:** `content/dot3q/weekly.json` → `quests[4].steps[2].text.vi`.
- **Hiện tại:** Quay lại bàn tin kể mẫu nào dễ dùng hơn. Một chỗ nhỏ cũng đáng sửa.
- **Đề xuất:** Quay lại bàn tin kể mẫu nào dễ dùng hơn.
- **Lý do:** 02: “Một chỗ nhỏ cũng đáng sửa” lặp cả tám tuyến, nhấn bài học thay vì kết việc.

### R043 · Nhiệm vụ

- **Tệp / khóa:** `content/dot3q/weekly.json` → `quests[5].steps[2].text.vi`.
- **Hiện tại:** Quay lại bàn tin kể mẫu nào dễ dùng hơn. Một chỗ nhỏ cũng đáng sửa.
- **Đề xuất:** Quay lại bàn tin kể mẫu nào dễ dùng hơn.
- **Lý do:** 02: “Một chỗ nhỏ cũng đáng sửa” lặp cả tám tuyến, nhấn bài học thay vì kết việc.

### R044 · Nhiệm vụ

- **Tệp / khóa:** `content/dot3q/weekly.json` → `quests[6].steps[2].text.vi`.
- **Hiện tại:** Quay lại bàn tin kể mẫu nào dễ dùng hơn. Một chỗ nhỏ cũng đáng sửa.
- **Đề xuất:** Quay lại bàn tin kể mẫu nào dễ dùng hơn.
- **Lý do:** 02: “Một chỗ nhỏ cũng đáng sửa” lặp cả tám tuyến, nhấn bài học thay vì kết việc.

### R045 · Nhiệm vụ

- **Tệp / khóa:** `content/dot3q/weekly.json` → `quests[7].steps[2].text.vi`.
- **Hiện tại:** Quay lại bàn tin kể mẫu nào dễ dùng hơn. Một chỗ nhỏ cũng đáng sửa.
- **Đề xuất:** Quay lại bàn tin kể mẫu nào dễ dùng hơn.
- **Lý do:** 02: “Một chỗ nhỏ cũng đáng sửa” lặp cả tám tuyến, nhấn bài học thay vì kết việc.

### R046 · EN

- **Tệp / khóa:** `content/dot3q/main.json` → `quests[2].summary.en`.
- **Hiện tại:** Ms. Thao cannot find a recipient for a paper bouquet. Page 3 suggests she has been looking for too few.
- **Đề xuất:** Ms. Thao has set a paper bouquet aside, unsure who should receive it. Page 3 suggests the flowers are meant for more people than she thought.
- **Lý do:** 10, 30: “looking for too few” tỉnh lược lạ và thiếu tự nhiên.

### R047 · EN

- **Tệp / khóa:** `content/dot3q/main.json` → `quests[5].steps[1].text.en`.
- **Hiện tại:** Deliver the lining parcel at the museum and examine the copied page-custody slip enclosed with it.
- **Đề xuất:** Deliver the parcel of lining paper to the museum. At the drop-off point, read the enclosed copy of the note listing who is keeping each page.
- **Lý do:** 27, 10: “lining parcel”, “page-custody slip” giống thuật ngữ hồ sơ.

### R048 · EN

- **Tệp / khóa:** `content/dot3q/main.json` → `quests[4].steps[2].text.en`.
- **Hiện tại:** Take the basket note copy to the public board outside the cathedral. Leave it in its marked slot, then report to Mr. Truc.
- **Đề xuất:** Take the copy of the basket note to the public board outside the cathedral. Leave it in the right slot, then report to Mr. Truc. Do not hand it to a passer-by.
- **Lý do:** 11 + Đúng dữ kiện: EN mất phủ định “không giao cho người qua đường”.

### R049 · EN

- **Tệp / khóa:** `content/dot3q/main.json` → `quests[11].title.en`.
- **Hiện tại:** A coat to wear again
- **Đề xuất:** A shirt to wear again
- **Lý do:** 10 + Đúng dữ kiện: thoại EN dùng shirt, tên lại đổi loại áo thành coat.

### R050 · EN

- **Tệp / khóa:** `content/dot3q/daily.json` → `quests[22].summary.en`.
- **Hiện tại:** The green thread still has use. Check how it winds onto a card. Read the sample or ask at the desk; under 8 minutes, no purchase needed.
- **Đề xuất:** The blue thread can still be used. Check how to wind it onto a card. Read the sample or ask at the desk; under 8 minutes, no purchase needed.
- **Lý do:** 10 + Đúng dữ kiện: summary dùng green nhưng title và lời bước cùng dùng blue.

### R051 · EN

- **Tệp / khóa:** `content/dot3q/daily.json` → `quests[19].steps[0].text.en`.
- **Hiện tại:** The sample should be readable from the public standing point.
- **Đề xuất:** You should be able to read the sample from the public path, without going up to the railing.
- **Lý do:** 27, 11: “public standing point” dịch cứng và bỏ lời nhắc không cần sát lan can.

### R052 · EN

- **Tệp / khóa:** `content/dot3q/side.json` → `quests[13].steps[1].text.en`.
- **Hiện tại:** Read the note at the public bridge marker and return along the safe route.
- **Đề xuất:** Read the note at the public bridge marker. Rest in a safe spot before heading back.
- **Lý do:** 10 + Đúng dữ kiện: bản hiện tại thay việc ngồi nghỉ an toàn bằng quay về theo đường an toàn.

### R053 · EN

- **Tệp / khóa:** `content/dot3q/side.json` → `quests[11].steps[2].text.en`.
- **Hiện tại:** Return the sample to Phuc at the desk, folds intact. A picture found, a doorway kept clear.
- **Đề xuất:** Return the sample to Phuc at the desk, keeping the paper folded. The entrance is still clear.
- **Lý do:** 02, 30: “A picture found, a doorway kept clear” là cặp nhịp khẩu hiệu dịch theo khuôn.

### R054 · EN

- **Tệp / khóa:** `content/dot3q/side.json` → `quests[18].summary.en`.
- **Hiện tại:** Visit Hoang Van Thu bridge whenever you like, by day or after dark. Assembling the book does not depend on this outing.
- **Đề xuất:** Visit cầu Hoàng Văn Thụ whenever you like, by day or after dark. You can finish assembling the book before making this trip.
- **Lý do:** 10 + Địa phương đúng mức: phục hồi dấu tên cầu, giảm giọng mô tả phụ thuộc kỹ thuật.

### R055 · EN

- **Tệp / khóa:** `content/dot3q/dialogues.json` → `dialogues[12].nodes[6].text.en`.
- **Hiện tại:** Let’s keep the painted window. The chipped cup can hold pens; I’ll turn the sound cups’ handles out.
- **Đề xuất:** Let’s keep the painted window. The chipped cup can hold pens; I’ll turn the intact cups so their handles face out.
- **Lý do:** 10, 30: “sound cups’ handles” nặng và xa khẩu ngữ trong cảnh thân mật.

### R056 · NPC

- **Tệp / khóa:** `js/npcs.js` → `questNpcEntries.lines[0].vi (dòng 36)`.
- **Hiện tại:** Bạn ghé đúng lúc đấy, mình đang có chuyện muốn hỏi.
- **Đề xuất:** Ghé đây một lát nhé, có chuyện muốn hỏi.
- **Lý do:** 07, 30: lời dự phòng chung kéo cả cô/bác/chú về mình–bạn; lược xưng hô để câu dùng chung không xung đột.

### R057 · NPC

- **Tệp / khóa:** `js/npc_talk_data.js` → `01:work:4.vi (dòng 10)`.
- **Hiện tại:** Mình rửa cốc xong rồi, đợi chút nhá.
- **Đề xuất:** Cốc rửa xong rồi, đợi một chút nhé.
- **Lý do:** 30: cụm “mình… xong rồi” như tự báo tiến độ; đảo về đồ đang được khách đợi, giữ nguyên việc và lời chờ.

### R058 · NPC

- **Tệp / khóa:** `js/npc_talk_data.js` → `14:work:0.vi (dòng 84)`.
- **Hiện tại:** Ngồi xích lô ngắm phố chậm rãi nhá.
- **Đề xuất:** Đi xích lô một vòng không? Ngồi ngắm phố cho thong thả.
- **Lý do:** 30: lời mời hiện giống lời hướng dẫn/quảng bá; câu hỏi cho khách đáp.

### R059 · NPC

- **Tệp / khóa:** `js/npc_talk_data.js` → `40:work:1.vi; expand.roles[39].dialogue[1].vi (dòng 241)`.
- **Hiện tại:** Mình thích ngắm những mái thuyền xa.
- **Đề xuất:** Thích ngồi ngắm mái thuyền ngoài xa.
- **Lý do:** 10, 30: “những mái thuyền xa” là tổ hợp gượng. Giữ chi tiết mái, không tự đổi sang cánh buồm.

### R060 · EN

- **Tệp / khóa:** `js/npc_talk_data.js` → `40:work:1.en; cùng hook trong expand/voice_manifest (dòng 241)`.
- **Hiện tại:** I like watching the distant boat roofs.
- **Đề xuất:** I like watching the roofs of the boats in the distance.
- **Lý do:** 10: distant boat roofs nghe như nhãn bộ phận mô hình; nói rõ quan hệ, không thêm loại thuyền.

### R061 · Điện thoại / hoạt động

- **Tệp / khóa:** `js/life.js` → `mount → cafe → chat[1][1] (dòng 113)`.
- **Hiện tại:** An afternoon slips by watching the street here.
- **Đề xuất:** Time slips by watching the street here.
- **Lý do:** 10 + Đúng dữ kiện: chọn ngẫu nhiên theo vòng 6 giây, không kiểm giờ; EN tự thêm afternoon.

### R062 · Điện thoại / hoạt động

- **Tệp / khóa:** `js/phone/apps.js` → `callScreen: cả hai lần tr() cùng chuỗi (dòng 73)`.
- **Hiện tại:** Gọi thoại mở khi máy chủ hỗ trợ
- **Đề xuất:** Máy chủ này chưa hỗ trợ gọi thoại.
- **Lý do:** 27, 30: “mở khi” giống kế hoạch triển khai, cần nói trạng thái hiện tại.

### R063 · Mô tả

- **Tệp / khóa:** `js/shared/life2.js` → `FISH fish_ca_ro_phi.description (dòng 4)`.
- **Hiện tại:** Loài cá nước ngọt quen thuộc, sống được ở đoạn sông nước pha.
- **Đề xuất:** Loài cá nước ngọt quen thuộc, sống được cả ở đoạn sông nước lợ.
- **Lý do:** 10, 14: “nước pha” cụt, không cho biết pha gì; diễn đạt đúng loại nước được mô tả.

### R064 · EN

- **Tệp / khóa:** `js/shared/life2.js` → `FISH fish_ca_ro_phi.descriptionEn (dòng 4)`.
- **Hiện tại:** A familiar freshwater fish that can live where river water mixes.
- **Đề xuất:** A familiar freshwater fish that can also live in brackish river water.
- **Lý do:** 10, 14: water mixes thiếu đối tượng, nghe dịch dang dở; đồng bộ câu VI về nước lợ.

### R065 · Mô tả

- **Tệp / khóa:** `js/shared/quan.js` → `DISHES che.story (dòng 23)`.
- **Hiện tại:** Cốc chè mát lành để ngồi nghỉ chân sau một vòng phố.
- **Đề xuất:** Cốc chè mát lành, ăn lúc nghỉ chân sau một vòng phố.
- **Lý do:** 10, 30: cốc chè không phải vật để ngồi; sửa quan hệ hành động.

### R066 · Mô tả

- **Tệp / khóa:** `js/landmarks.js` → `LANDMARKS market.fact.vi (dòng 110)`.
- **Hiện tại:** 💡 Cái tên Chợ Sắt còn giữ lại một nét của khu chợ cũ.
- **Đề xuất:** 💡 “Sắt” trong tên chợ nhắc tới kết cấu khung thép của khu chợ xưa.
- **Lý do:** 02, 14: lặp text nhưng dùng “một nét” mơ hồ; chỉ dùng dữ kiện đã có.

### R067 · EN

- **Tệp / khóa:** `js/landmarks.js` → `LANDMARKS station.text.en (dòng 155)`.
- **Hiện tại:** Its French-style facade is a familiar arrival for train passengers.
- **Đề xuất:** Train passengers arriving in Hải Phòng will recognise its French-style facade.
- **Lý do:** 10: mặt tiền không thể là an arrival; giữ ý nhận ra mặt tiền.

### R068 · Hội

- **Tệp / khóa:** `js/club_app.js` → `errors.successor_required[0] (dòng 26)`.
- **Hiện tại:** Quyền sẽ tới người có chức và thâm niên phù hợp trong hội.
- **Đề xuất:** Người tiếp quản phải đáp ứng điều kiện về chức vụ và thời gian tham gia Hội.
- **Lý do:** 14, 27: “quyền sẽ tới” mơ hồ trong báo lỗi điều kiện; không tự thêm ngưỡng.

### R069 · Hội

- **Tệp / khóa:** `js/club_app.js` → `errors.photo_unavailable[0] (dòng 33)`.
- **Hiện tại:** Ảnh dự thi mở khi máy chủ nối chế độ chụp ảnh nhé.
- **Đề xuất:** Máy chủ này chưa hỗ trợ dùng ảnh chụp trong game để dự thi.
- **Lý do:** 27, 25: “nối chế độ” là lời triển khai lọt vào UI.

### R070 · EN

- **Tệp / khóa:** `js/club_app.js` → `errors.photo_unavailable[1] (dòng 33)`.
- **Hiện tại:** Contest photos open when the server connects in-game captures.
- **Đề xuất:** This server does not yet support in-game photos for contest entries.
- **Lý do:** 10, 27: connects captures không tự nhiên khi báo trạng thái.

### R071 · Hội

- **Tệp / khóa:** `js/club_app.js` → `tab ranking (dòng 148)`.
- **Hiện tại:** Giữ tiến độ qua bản chính. Thưởng mùa là cúp trụ sở và danh hiệu.
- **Đề xuất:** Tiến độ của bạn được giữ khi chuyển sang bản chính thức. Phần thưởng mùa gồm cúp đặt ở trụ sở và danh hiệu.
- **Lý do:** 10, 27: “qua bản chính”, “cúp trụ sở” nén quá mức, khó hiểu.

### R072 · Hội

- **Tệp / khóa:** `js/club_app.js` → `tab chat (dòng 151)`.
- **Hiện tại:** Chuyện trong hội thôi nhé. Tin chat tự mất sau 10 phút.
- **Đề xuất:** Trò chuyện trong Hội nhé. Tin nhắn tự mất sau 10 phút.
- **Lý do:** 10, 30: câu đầu có thể bị hiểu là nhắc kín chuyện; EN Keep it friendly cũng chưa cùng ý, cần đồng bộ khi sửa. Giữ 10 phút.

### R073 · Truyện

- **Tệp / khóa:** `js/ui/story3.js` → `photo branch button (dòng 177)`.
- **Hiện tại:** Đọc bảng địa danh (dự phòng ảnh)
- **Đề xuất:** Đọc bảng thay cho chụp ảnh
- **Lý do:** 25, 27: dự phòng là nhãn kỹ thuật, nói đúng phương án người chơi chọn.

### R074 · Truyện

- **Tệp / khóa:** `js/ui/story3.js` → `render → không có cảnh, completed=false (dòng 115)`.
- **Hiện tại:** Truyện đang chờ duyệt. Bạn có thể tiếp tục khám phá thành phố.
- **Đề xuất:** Chưa có truyện mới. Bạn cứ đi dạo quanh phố nhé.
- **Lý do:** 25: chờ duyệt là trạng thái biên tập, không phải chuyện của người chơi.

### R075 · Nhiệm vụ

- **Tệp / khóa:** `js/i18n.js` → `vi.allComplete (dòng 37)`.
- **Hiện tại:** 🏆 Bạn đã trở thành Người con của Thành phố Cảng!
- **Đề xuất:** 🏆 Đã nhận danh hiệu Người con của Thành phố Cảng!
- **Lý do:** 13, 28: hoàn thành việc khám phá bị nâng thành khẳng định căn tính; giữ tên danh hiệu.

### R076 · EN

- **Tệp / khóa:** `js/i18n.js` → `en.allComplete (dòng 269)`.
- **Hiện tại:** 🏆 You are now a true child of the Port City!
- **Đề xuất:** 🏆 Title earned: Child of the Port City!
- **Lý do:** 13, 28: true child dịch cứng; giữ tín hiệu nhận danh hiệu thay vì xác nhận căn tính.

### R077 · Thư / quà

- **Tệp / khóa:** `phaseD/writing/MAIL_TEMPLATES.md` → `Thông báo không có quà → VI (dòng 10)`.
- **Hiện tại:** Có vài thay đổi mới, bạn xem trong mục thông báo nhé. Lúc nào ghé phố cũng được, mình vẫn gặp nhau thôi.
- **Đề xuất:** Có vài thay đổi, bạn xem trong mục thông báo nhé.
- **Lý do:** 02, 12: “thay đổi mới” thừa; câu sau chốt thân quen theo khuôn, không có người gửi cụ thể. Đây là mẫu chưa gửi.

### R078 · Thư / quà

- **Tệp / khóa:** `phaseD/writing/MAIL_TEMPLATES.md` → `Thông báo không có quà → EN (dòng 10)`.
- **Hiện tại:** There are a few updates to read in the notices. Drop by when it suits you—we’ll see you around.
- **Đề xuất:** There are a few updates in the notices. Take a look when you have a moment.
- **Lý do:** 02, 08: câu kết thân tình chung và dấu ngang không thêm thông tin; giữ lời mời không giục.

## Nhận xét xuyên cảnh và lượt kiểm lại

Có **78 mục sửa cụ thể**, không nhân số theo hook trùng. Ngưỡng 10 câu đã vượt ngay cả khi bỏ các đề nghị thiên về sở thích nhịp. Summary chương 5–6 và tám câu chốt tuần là từng vị trí thực tế.

Chương 4–6 còn dùng chung “Cho mình xem kỹ một chút nhé”, “Chuyện này bắt đầu từ đâu?”, “Mình xem dấu nhỏ trước đã”, “Mình đặt gọn ở đây”, “Mình chừa một dòng trống”, “Ừ, lúc nào tiện mình lại ghé”. Không nên thay cả loạt bằng những câu đồng nghĩa cho đủ biến thể. Phải đọc từng cạnh hội thoại: đang giữ đồ thì đáp việc đặt đồ; đang ghi chú thì đáp lời ghi; với cô Mận/bác Trực dùng cháu theo quan hệ đã có. Những mục cụ thể ở trên cho thấy chỗ khuôn đã làm lệch trao–nhận.

STORY_ROLES còn ánh xạ cô Mận vào nghề hướng dẫn viên, bác Trực vào người bán sách, Thảo vào người bán hoa tươi, chú Lộc vào người chăm cây. Vì vậy lời đọc mục lục/cắt gốc hoa có thể chen vào giọng nhân vật truyện làm sổ/hoa giấy. Đây là quan sát từ ánh xạ nguồn, chưa phải kết quả nghe mọi tổ hợp runtime. Khi sửa cần kiểm lời được chọn thực tế rồi chọn biến thể hợp vai; đừng sửa toàn bộ nghề bán hoa để chữa riêng Thảo. Câu chung chiếm 28/33 lựa chọn văn bản mỗi nghề, nên cần đọc cả chuỗi để đánh giá giọng; một câu riêng lẻ tự nhiên chưa bảo đảm nhân vật phân biệt được.

Đã kiểm lại câu đề xuất theo xưng hô, việc/nơi đến, dữ kiện/điều kiện và câu chốt thừa. Giữ các đối lập có thông tin như cốc mẻ cắm bút/cốc nguyên để uống, phong bì chưa dán, nét đèn hở; không xóa chỉ vì có từ “không”. Giữ ba chiếc cốc/ba màu, đủ bảy trang, thời lượng và hai cách làm khi là dữ kiện. Không đánh dấu mọi cảm thán, lời cảm ơn, nhá/nhể hay bộ ba là lỗi. Những câu bác Nghiêm dùng bút chì để còn tẩy, Thảo đùa bó hoa sắp to bằng chị, người chơi cờ chưa biết đi quân nào nên giữ.

Đã rà tiêu chí 01–30; lỗi nổi bật ở 02, 07, 10, 14, 15, 25, 27, 30. Không ép thêm phát hiện mượn uy tín, sót lời trợ lý hay ngoặc cong chỉ để phủ đủ số mẫu. Lỗi VI/EN khác nghĩa hoặc sai vai được ghi rõ, không coi đó là bằng chứng xác định tác giả AI.

Ưu tiên lượt sửa sau: người đang nói/xưng hô → EN mất hoặc đổi dữ kiện → lời đáp đúng lượt → summary/câu chốt theo khuôn → đọc lại toàn chuỗi VI/EN. Câu đề xuất chỉ nêu phía đang lỗi; khi sửa cần đồng bộ ngôn ngữ còn lại và hook tương ứng, giữ khóa/biến/logic. Không chạy kiểm thử hay kiểm trình duyệt trong lượt chỉ đọc này; chưa chứng nhận vừa khung hiển thị.

KẾT LUẬN: CẦN SỬA


## Đã sửa

W-FIX-1 · 26/10/2026 · nhánh `d-writing`, nền `49bd0e0c`.

- Đã sửa đủ **R001–R078** tại các vị trí nêu trong báo cáo; kiểm tự động xác nhận cả 78 vị trí đã đổi. Đồng bộ EN khi VI đổi ý, bỏ câu chốt ở cả hai ngôn ngữ và sửa bản sao N4/voice_manifest. Giữ nguyên khóa, biến, nhánh, điều kiện, thưởng và nhập môn/Linh.
- Rà thêm chương 4–6: giữ cháu trong quan hệ đã lập với cô/bác/chị; thay các đáp “đặt gọn ở đây/chừa một dòng trống” bằng đáp đúng việc của từng nhánh (túi cúc, mẫu chỉ, ảnh vá áo, cốc, giấy ướt, dây, thiệp, nét đèn). Không đổi câu hỏi dùng chung chỉ để tạo biến thể.
- Đọc trực tiếp Humanizer 3.1.0, không chạy script vendor: đánh dấu mẫu ở câu và chuỗi cảnh, viết lại, đọc lại theo vai, đối chiếu dữ kiện rồi kiểm lần cuối các đối lập, câu chốt, bộ ba, dấu ngang và nhãn. Bổ sung chín mẫu trước→sau trong SAMPLES.md.
- Kiểm `speakerId` từng lượt: cảnh 4.1 mở bằng Mận nhưng hai nhánh reply do Trực nói, nên R022 giữ “bác”, không đổi máy móc cả cảnh thành “cô”. STORY_ROLES vẫn chọn theo nghề như trước; quan sát về khả năng lời nghề chen vào truyện là giới hạn còn lại của cơ chế chọn, không thay ánh xạ/logic trong gói sửa chữ này. Chưa có kiểm nghe/runtime bằng trình duyệt.

| Kiểm | Kết quả |
|---|---|
| Lint dấu + độ dài `node tools/qa/writing_content.mjs --base 49bd0e0c` | Đạt: 200 chuỗi đổi trong phạm vi công cụ; dài nhất 161/280 ký tự; NFC, Unicode, biến, cặp VI/EN, hook N4; dữ liệu ngoài chữ, logic runtime và nhập môn không đổi. Bổ sung life2 vào công cụ. story3 kiểm diff riêng (chỉ hai cặp literal) và `node --check`. |
| `node tools/check_i18n.mjs` | Đạt: khóa, chữ, Unicode và placeholder. |
| `node tools/qa/dot3q_content.mjs` | Đạt: 143 nhiệm vụ, 14 bước, 48 hội thoại, 11 NPC, 14 dấu. |
| `tests/net` với register.mjs | 438 bài: **434 đạt, 3 lỗi, 1 bỏ qua**. |
| Kiểm riêng nametags + roadprobe | **19/19 đạt**; giữ log cả lượt toàn mạng lỗi. |
| Kiểm truyện sau lượt cuối | story3_schedule + dot3q_review: **6/6 đạt**. |
| Pages + wave7 (`ESBUILD_WORKER_THREADS=0`) | **79 đạt, 1 bỏ qua, 0 lỗi** (80 bài). |

Ba lỗi của lượt toàn mạng: nametags (heap), roadprobe (ngưỡng thời gian truy vấn) và traffic16_sim (40 xe không tiến đủ 1 m trong hơn 150 giây). Trùng ba bài đã được WRITE_A_REPORT.md ghi nhận; các tệp triển khai và bài kiểm tương ứng không đổi trong W-FIX-1. Hai bài đầu qua khi chạy riêng; không kết luận bộ mạng toàn xanh hoặc coi mô phỏng giao thông đã được sửa.

Bằng chứng lưu ngoài worktree: `C:/Users/Admin/hp-world-work/phaseD/writing/w-fix-1-*.log` và `w-fix-1-changes.json`. Kiểm độ dài là kiểm tĩnh, chưa xác nhận tràn khung bằng ảnh. Không mở trình duyệt, không chạy script vendor, không tạo tác tử con, không push/phát hành.
