# Nghe NPC đời thường — 24/10/2026

Rà đủ **150 ID**, sửa **150 câu** (147 đổi lời). Yêu cầu độ dài mới tác động cả nhóm phản xạ/rao/chào/thời tiết; vì vậy số sửa vượt dự kiến 40–70. Bản chọn cuối dùng lại **28 bản thu khớp nguyên lời/thẻ/cấu hình** từ lượt dở, chỉ gửi lời sửa chưa có bản thu và các retake có cờ. Giữ nhóm **32/30/20/20/16/28/4**, sáu vai, thông tin và tín hiệu nhập môn. Chưa có người Hải Phòng nghe duyệt.

- [reel_voice_v3.mp3](C:/Users/Admin/hp-world-work/ai33/pilot/reel_voice_v3.mp3): đủ 150 ID, **05:50.35**.
- [reel_voice_casual_AB.mp3](C:/Users/Admin/hp-world-work/ai33/pilot/reel_voice_casual_AB.mp3): 10 cặp **v2 → đời thường**, **00:58.31**, ID 003/007/033/035/038/040/063/083/127/136. Nghỉ 0,55 giây trong cặp, 0,85 giây giữa cặp; gain chung. Không tăng tốc hoặc cắt lời.
- Bộ v2 giữ nguyên tại [voice_v2_prev/LISTEN.md](C:/Users/Admin/hp-world-work/ai33/pilot/voice_v2_prev/LISTEN.md), script/6 giọng/300 OGG–MP3 và metadata cũ; hai reel v2 cũ vẫn còn.

## Độ dài theo tình huống

Đếm đơn vị cách nhau bằng khoảng trắng của tiếng Việt (thường là tiếng/âm tiết), không tính dấu câu/thẻ. Mỗi ô là **nhỏ nhất / trung vị / lớn nhất**. Phân loại theo lúc phát, tách chào đi ngang khỏi hội thoại bấm nói chuyện. Đây là đề xuất metadata cho tích hợp; lượt này xuất pilot, không sửa bộ phát thoại trong game.

| Tình huống | Số ID | V2: từ/clip | Mới: từ/clip | Dài nhất/câu mới |
|---|---:|---:|---:|---:|
| Phản xạ đường | 32 | 7/9/11 | 2/3/4 | 4 |
| Chào đi ngang/lại gần | 12 | 8/9/11 | 3/4/6 | 6 |
| Bấm nói chuyện | 18 | 8/9.5/12 | 5/8/9 | 8 |
| Rao/mời lặp | 20 | 8/10/11 | 3/5/6 | 6 |
| Lẩm bẩm thời tiết | 20 | 8/10/12 | 2/4/6 | 6 |
| Giao việc | 16 | 8/10/12 | 6/8/11 | 9 |
| Nhập môn | 28 | 7/10/14 | 7/9/16 | 10 |
| Câu chuyện | 4 | 9/10/10 | 8/9/9 | 9 |

Kiểm tự động: **0 vi phạm từ**, các câu giao việc/nhập môn/truyện ≤10 từ/câu; hội thoại bấm ≤12 từ/1–2 câu. Phản xạ MP3 sau trim **0.51–1.54 giây**, trung vị 1.12, giới hạn kiểm 1,55 giây cho yêu cầu “khoảng 1,5”. Không rút thời lượng bằng tăng tốc. Mỗi tình huống có ≥3 lời khác nhau: va chạm 4, suýt va 9, bị chắn 7, bị còi 3, xe phóng qua 5; thêm 4 câu nhường/tấp lề. `reaction_scenario` và `ideaId`/`variant` mới nhóm đúng các biến thể này; `previousIdeaId`/`previousVariant` giữ dấu vết cặp cũ. Không nối lại phản xạ đã đổi tình huống bằng cặp ID ý tưởng cũ.

Clip có nhiều câu được căn theo timestamp từ STT độc lập, giữ nguyên mẫu âm thanh, chèn thêm lặng nếu cần để có **ngắt ≥0,3 giây**, rồi hậu kỳ. Phụ đề mỗi câu tại `voice_casual/subtitles/*.vi.srt` và `*.en.srt`, sao chép sang `voice_v2/subtitles/`; cue trong report. Không dùng một phụ đề dài cho cả đoạn. [Bảng máy đầy đủ/histogram](C:/Users/Admin/hp-world-work/ai33/pilot/voice_casual/length-audit.json).

## Giọng, thẻ và kiểm phát âm

Giữ [sáu giọng/cấu hình đã chốt](C:/Users/Admin/hp-world-work/ai33/pilot/voice_v2_prev/selected-voices.json): Khải Lotis/V05, Hiếu Trần/V07 stability gửi 0; Yuna/V06, Mai Hoàng/V08, Eldrin/V13, Chieko/V14 gửi 0,5; similarity_boost 0,75, style 0; `elevenlabs_<id>`, model `eleven_v3`, language vi. Chưa chứng minh ai33 chuyển tiếp voice_settings. Không thay casting.

Đối chiếu [tài liệu ElevenLabs](https://elevenlabs.io/docs/best-practices/prompting) và [audio tags](https://help.elevenlabs.io/hc/en-us/articles/35869142561297-How-do-audio-tags-work-with-Eleven-v3). Dùng lại 30 probe đã có: sáu giọng × `[chuckles]`/`[sighs]`/`[curious]`/`[softly]`/`[warmly]`. Đọc toàn bộ transcript: không thấy tên thẻ tiếng Anh hoặc phần đọc phiên âm tên thẻ. Đây là kiểm máy trên mẫu thử, không bảo đảm mọi tag/take đều đúng sắc thái. Đã kiểm lại trên từng take chọn; không phát hiện thẻ bị đọc ra chữ. Dấu “!” từ 132 còn 18 câu, tập trung cảnh giật mình/cảnh báo. Phần lớn không thẻ; không còn `[excited]`/`[cheerfully]` quảng cáo đều đều.

Faster-Whisper **medium CPU int8, hai luồng, Windows Idle**, không GPU, không initial_prompt, beam 5, không condition_on_previous_text. QA đủ **150/150** bản chọn: **93 khớp, 57 cờ cần nghe**, WER TB **11.66%**. Chuẩn hóa NFC/dấu câu, nhá≈nhé, nhể≈nhỉ; N/L chỉ cặp đã đánh dấu; tr≈ch, gi≈d, s≈x; giữ dấu thanh khác. Mỗi câu tối đa một từ N/L, nhập môn/giao việc không pha; chỉ bạn trẻ câu 149 dùng “chill”. Cờ STT không phải kết luận phát âm sai, STT không thay nghe duyệt ngữ điệu Hải Phòng. [QA](C:/Users/Admin/hp-world-work/ai33/pilot/voice_casual/selected-qa.json).

Đối chiếu thêm **8 cờ WER nặng nhất bằng large-v2 CPU int8, hai luồng, Idle**, chạy sau medium, không GPU/prompt; 1/8 khớp theo cùng phép so. Giữ nguyên điểm/cờ medium, không lấy transcript thuận lợi hơn để hạ WER. Cờ còn gồm cách đặt dấu khoẻ/khỏe, chữ số và phiên âm La-tinh ở câu cực ngắn. [Đối chiếu độc lập](C:/Users/Admin/hp-world-work/ai33/pilot/voice_casual/secondary-review.json.results.json.qa.json).

Hậu kỳ cùng `postprocess.py`: trim chừa 40 ms, compressor nhẹ, loudnorm hai lượt, 48 kHz mono, Opus 32k + MP3 128k; kiểm decode/true peak/SHA256 đủ 300 tệp. Reel dùng gain chung và limiter đỉnh chung nếu đo sau codec vượt −1 dBTP. Reel đạt -16.00/-16.00 LUFS; peak -4.31/-4.66 dBTP. [Report](C:/Users/Admin/hp-world-work/ai33/pilot/voice_casual/length-postprocess-report.json).

## Credit, phục hồi và tái lập

Gross **9,300/12.000 credit**, **296 task**, tính cả 30 probe, mọi lời nháp dài đã tạo trước khi dừng và mọi take loại; không trừ refund giả định. Phục hồi đúng bốn ID dở 125–128, không tạo trùng. Ba STT lịch sử được đối soát cùng lúc (8+1.016+178 credit), thuộc đợt trước, loại khỏi chi phí casual; vì vậy không dùng chênh `budget.spent` đơn thuần để tính đợt này. Đếm task ID riêng, đối chiếu `budget.tasks` và ledger.

Key chỉ client đọc từ tệp. Admission giữ nguyên: phân trang đủ, tối đa 8 task/3 STT, TTS lô ≤5, không with_transcript, không gửi lại tạo mơ hồ, không xóa để lách queue. Lúc chốt kiểm đủ 812 task, **0 active**, không còn reservation casual. Ngân sách task riêng tại `voice_casual/session.json`; ledgers ở thư mục ai33 cha. Không push/tích hợp game.

Tái lập từ repo: `voice-casual-prepare.py` → `voice-casual-lengths.py` → `voice-casual-run.mjs length-production.json` + `voice-casual-qa.py` + `voice-casual-master.py`; retake có giới hạn qua `voice-casual-select.py`; `voice-casual-reels.py` → `voice-casual-audit.mjs` → `voice-casual-publish.py`. Kết quả và ID cũ được giữ để tiếp tục idempotent, không chạy lại tạo từ đầu. Dữ liệu nghe/request/audio ở ngoài Git; snapshot lời/QA/bảng độ dài/tổng kết trong `docs/ai/`.

## Trước → sau từng câu đã sửa

| ID / nhóm / vai | Trước (gồm thẻ) | Sau (gồm thẻ) |
|---|---|---|
| hp_voice_001 / traffic / V13 | [startled] Ối giời ơi! Chậm thôi nhá, đường còn ướt! | Ơ kìa! |
| hp_voice_002 / traffic / V13 | [annoyed] Ơ kìa, đi đứng thế à! Trơn đấy, từ từ thôi! | Chậm thôi! |
| hp_voice_003 / traffic / V14 | [gasps] Ối! Có sao không?! Để tôi đỡ xe cho! | Có sao không? |
| hp_voice_004 / traffic / V14 | [startled] Giật cả mình! Người ổn chứ? Dựng xe lên nào. | Người ổn chứ? |
| hp_voice_005 / traffic / V07 | [curious] Ơ, cho tôi qua một tí được không nhỉ? | Cho tôi qua với. |
| hp_voice_006 / traffic / V07 | [annoyed] Đứng kín cả rồi! Nhường tôi một nối với nào! | Nhường chút nhá. |
| hp_voice_007 / traffic / V14 | [annoyed] Giời ạ, còi vừa thôi! Nghe rồi mà! | Còi vừa thôi. |
| hp_voice_008 / traffic / V14 | [startled] Biết rồi, biết rồi! Tôi tránh ngay đây! | Nghe rồi mà. |
| hp_voice_009 / traffic / V08 | [gasps] Khoan đã! Xe đang tới, đợi nó qua! | Xe kìa! |
| hp_voice_010 / traffic / V08 | [annoyed] Ơ hay! Ngó hai bên đã rồi hãy sang chứ! | Coi chừng xe! |
| hp_voice_011 / traffic / V13 | [annoyed] Đỏ rồi kìa! Đợi một nát, vội cái gì! | Phóng khiếp thế! |
| hp_voice_012 / traffic / V13 | [chuckles] Đèn chưa đổi mà! Cứ thong thả, ai giục đâu. | Đừng còi nữa mà. |
| hp_voice_013 / traffic / V14 | [annoyed] Lùi một tí nào! Tôi nhường nối cho đây! | Nhường tôi một nối. |
| hp_voice_014 / traffic / V14 | [startled] Đứng nại đã! Để tôi tránh trước, suýt nữa! | [startled] Suýt nữa! |
| hp_voice_015 / traffic / V05 | [curious] Hẹp thế này… mình qua lần lượt nhá? | Cho mình nhờ tí. |
| hp_voice_016 / traffic / V05 | [cheerfully] Từng người một nào! Thế, qua dễ ngay! | Mình qua với nhá. |
| hp_voice_017 / traffic / V06 | [startled] Khoan, giữ khoảng cách! Xe trước dừng rồi kìa! | Xe dừng kìa! |
| hp_voice_018 / traffic / V06 | [gasps] Ơ, phía trước dừng rồi! Giảm tốc ngay nhá! | Sát quá! |
| hp_voice_019 / traffic / V13 | [annoyed] Rẽ chậm thôi! Góc lày khuất, có thấy gì đâu! | Giời ơi, xe! |
| hp_voice_020 / traffic / V13 | [curious] Ngó góc đường chưa? Rồi, rẽ từ từ nhá. | Phóng gì khiếp thế! |
| hp_voice_021 / traffic / V14 | [sighs] Đông thế lày… xuống dắt xe cho chắc nào. | Đông thế lày. |
| hp_voice_022 / traffic / V14 | [annoyed] Đông người quá! Xuống xe, đi bộ thôi! | Kín cả lối rồi. |
| hp_voice_023 / traffic / V07 | [startled] Ối, vũng nước! Tránh nhẹ thôi, đừng đánh lái gấp! | Ơ, xe qua kìa! |
| hp_voice_024 / traffic / V07 | [annoyed] Chậm nào! Bắn nước lên người ta bây giờ! | Bắn nước rồi kìa! |
| hp_voice_025 / traffic / V14 | [cheerfully] Sát lề này! Tôi đứng đây chờ, cứ yên tâm. | Sát lề nhá. |
| hp_voice_026 / traffic / V14 | [sighs] Tấp vào chỗ trống đã… tôi đợi được mà. | Tấp vào đây. |
| hp_voice_027 / traffic / V08 | [chuckles] Bạn đi trước đi! Tôi có chạy đi đâu đâu. | Đi trước đi. |
| hp_voice_028 / traffic / V08 | [cheerfully] Đường thoáng rồi đấy! Qua trước đi nào! | Qua đi nhá. |
| hp_voice_029 / traffic / V13 | [startled] Khoan lùi! Ngoái lại xem có ai không đã! | [startled] Khoan lùi! |
| hp_voice_030 / traffic / V13 | [shouting] Có người đằng sau! Lùi chậm thôi! | [startled] Đằng sau có người! |
| hp_voice_031 / traffic / V14 | [gasps] Ôi, quệt rồi! Người có sao không? Xem lại xe đã. | Ui da! |
| hp_voice_032 / traffic / V14 | [sighs] May quá, không ai đau! Giờ kiểm tra xe nhá. | Đau chỗ lào không? |
| hp_voice_033 / greeting / V05 | [cheerfully] Ơ, chào bạn! Mới đến phố mình à? | Đi đâu đấy? |
| hp_voice_034 / greeting / V05 | [excited] Chào nhá! Lạc đường cứ gọi mình, biết là chỉ ngay! | Lạc đường à? |
| hp_voice_035 / greeting / V06 | [cheerfully] Sáng rồi! Phố lên tiếng, vui ghê nhể! | [curious] Ăn gì chưa? |
| hp_voice_036 / greeting / V06 | [excited] Chào buổi sáng! Trời đẹp thế này, đi thôi! | Dậy sớm thế? |
| hp_voice_037 / greeting / V13 | [exhausted] Trưa rồi… nghỉ chân một nát đi, nắng khiếp! | Nghỉ chân một nát nhé. |
| hp_voice_038 / greeting / V13 | [sighs] Nắng thế lày! Vào bóng mát ngồi đã nào. | Nắng thế, không đội mũ à? |
| hp_voice_039 / greeting / V14 | [cheerfully] Chiều mát rồi đấy! Đi dạo một vòng nhể? | Ra sông hóng gió à? |
| hp_voice_040 / greeting / V14 | [chuckles] Chào buổi chiều! Phố dịu hẳn, dễ chịu quá! | Đi chợ về đấy à? |
| hp_voice_041 / greeting / V07 | [cheerfully] Tối rồi mà bên này vẫn sáng trưng! Ghé chơi! | Ăn cơm chưa? |
| hp_voice_042 / greeting / V07 | [curious] Chào bạn! Về à? Đi lối có đèn cho rõ nhá. | Về à? Cẩn thận nhá. |
| hp_voice_043 / greeting / V14 | [excited] Ôi, nại gặp rồi! Vui quá đi mất! | Vẫn khoẻ chứ? |
| hp_voice_044 / greeting / V14 | [chuckles] Quen mặt quá rồi! Hôm nay định đi đâu đấy? | Lâu rồi mới gặp nhể. |
| hp_voice_045 / greeting / V08 | [cheerfully] Cứ hỏi đi! Biết chỗ nào, tôi chỉ chỗ ấy! | Cứ hỏi đi, biết thì tôi chỉ cho. |
| hp_voice_046 / greeting / V08 | [curious] Tìm chỗ nào thế? Đưa tôi xem nào. | Tìm chỗ nào thế? Đưa tôi xem nào. |
| hp_voice_047 / greeting / V13 | [chuckles] Ngồi đã! Vội gì nhể, chân có chạy mất đâu! | Ngồi nghỉ một tí nhé. |
| hp_voice_048 / greeting / V13 | [cheerfully] Ghế trống đây này! Ngồi nghỉ cho đỡ mỏi! | Ghế trống đây, ngồi cho đỡ mỏi. |
| hp_voice_049 / greeting / V14 | [sighs] Nghe rồi nhá… đợi tôi một tí thôi. | Nghe rồi nhá, đợi tôi một tí. |
| hp_voice_050 / greeting / V14 | [cheerfully] À, rõ rồi! Để tôi trả lời luôn nào. | À, ra thế. Để tôi xem nào. |
| hp_voice_051 / greeting / V13 | [curious] Cứ xem thong thả! Đã ưng cái nào chưa? | Cứ xem thong thả, ưng cái nào chưa? |
| hp_voice_052 / greeting / V13 | [chuckles] Chọn kỹ vào! Tôi còn ở đây, có đi đâu mà sợ. | Chưa ưng thì xem thêm, tôi đợi được. |
| hp_voice_053 / greeting / V14 | [cheerfully] Mai nại ghé nhá! Chuyện còn chưa hết đâu! | Mai nại ghé nhá, mình chuyện tiếp. |
| hp_voice_054 / greeting / V14 | [sighs] Thế, hẹn gặp lại! Đi đường cẩn thận đấy nhá. | [warmly] Ừ, về nhá. Đi đường cẩn thận. |
| hp_voice_055 / greeting / V07 | [curious] Ơ, có chuyện vui à? Kể nghe với nào! | Có chuyện gì vui à? Kể nghe với. |
| hp_voice_056 / greeting / V07 | [chuckles] Cười tươi thế! Hôm nay được tin gì vui hử? | Cười tươi thế, có tin gì vui hử? |
| hp_voice_057 / greeting / V14 | [curious] Ngó quanh mãi… tìm người quen ở đây à? | Tìm người quen à? Tôi gọi giúp cho. |
| hp_voice_058 / greeting / V14 | [cheerfully] Cần gặp ai? Lói tôi nghe, biết thì gọi giúp! | Tìm ai đấy? Lói tôi nghe xem. |
| hp_voice_059 / greeting / V08 | [curious] Chuyện ấy tôi chưa rõ… để hỏi hộ một tiếng nhá? | Chuyện ấy tôi chưa rõ. Để hỏi hộ nhá. |
| hp_voice_060 / greeting / V08 | [sighs] Chờ tí! Chuyện lày phải hỏi lại cho chắc đã. | Đợi tí, chuyện này tôi hỏi lại đã. |
| hp_voice_061 / greeting / V13 | [excited] May quá! Cảm ơn nhá, giúp đúng lúc thật! | Bạn giúp đúng lúc đấy. Cảm ơn nhá. |
| hp_voice_062 / greeting / V13 | [laughs] Có bạn đỡ một tay, nhẹ cả người! Cảm ơn nhiều! | Đỡ hẳn rồi, cảm ơn bạn nhiều. |
| hp_voice_063 / hawker / V14 | [shouting] Trà lóng đây! [cheerfully] Ghé nghỉ chân, khách ơi! | Trà lóng đây. |
| hp_voice_064 / hawker / V14 | [excited] Trà vừa pha đấy! Thơm chưa, mời vào ngồi nào! | Trà vừa pha, mời vào ngồi. |
| hp_voice_065 / hawker / V13 | [shouting] Phở mới đây! [cheerfully] Còn nghi ngút, mời khách nào! | Phở mới đây. |
| hp_voice_066 / hawker / V13 | [excited] Bát phở lóng hổi đây! Ghé ăn cho ấm bụng nào! | Phở lóng hổi đây. |
| hp_voice_067 / hawker / V14 | [cheerfully] Xe sẵn rồi! Đi đâu đấy, tôi chở cho! | Đi đâu, tôi chở cho. |
| hp_voice_068 / hawker / V14 | [shouting] Ai cần xe nào! [cheerfully] Có chuyến là gọi tôi nhá! | Cần xe thì gọi tôi nhá. |
| hp_voice_069 / hawker / V07 | [sighs] Gói khô cả rồi! Nhận hộ tôi, may mà kịp! | Hàng gói khô rồi nhá. |
| hp_voice_070 / hawker / V07 | [chuckles] Buộc chắc thế này, yên tâm! Nhận hàng nhá! | Buộc chắc rồi, cầm nhá. |
| hp_voice_071 / hawker / V14 | [excited] Góc lày lên ảnh đẹp lắm! Đứng thử xem nào! | Góc lày chụp đẹp đấy. |
| hp_voice_072 / hawker / V14 | [laughs] Ánh sáng đẹp quá! Đứng yên, tôi chụp giúp cho! | Tôi chụp giúp cho. |
| hp_voice_073 / hawker / V08 | [cheerfully] Dạo ven sông à? Lối này này, mát lắm! | Ven sông lối này nhá. |
| hp_voice_074 / hawker / V08 | [curious] Muốn xem phố hử? Lại đây, tôi chỉ đường cho! | Xem phố à? Tôi chỉ cho. |
| hp_voice_075 / hawker / V13 | [shouting] Chỗ ngồi mát đây! [cheerfully] Mỏi chân thì ghé nào! | Ghé nghỉ chân đã. |
| hp_voice_076 / hawker / V13 | [excited] Lước sẵn rồi đấy! Ghé ngồi, uống một cốc nào! | Có lước đây, mời ngồi. |
| hp_voice_077 / hawker / V14 | [cheerfully] Dây câu xong rồi! Chọn chỗ nào cho chắc chân nhỉ? | Dây câu sẵn rồi. |
| hp_voice_078 / hawker / V14 | [curious] Định ngồi câu à? Tìm chỗ khô đã, trơn đấy! | Chỗ kia khô hơn đấy. |
| hp_voice_079 / hawker / V13 | [chuckles] Đàn nên dây rồi! Nghe tôi dạo một đoạn nhá! | Nghe đàn một tí nhá. |
| hp_voice_080 / hawker / V13 | [excited] Nghỉ chân nhá! Tôi chơi một đoạn cho vui! | Ngồi nghỉ, nghe đàn nhá. |
| hp_voice_081 / hawker / V14 | [shouting] Xe về ga đây! [cheerfully] Ai về ga thì ghé nào! | Xe về ga đây. |
| hp_voice_082 / hawker / V14 | [excited] Cần về ga hử? Hỏi tôi, xe đang sẵn đây! | Về ga à? Xe sẵn đây. |
| hp_voice_083 / weather / V07 | [sighs] Giời ơi, lại mưa! Vào hiên đứng cùng tôi nào! | [sighs] Lại mưa rồi. |
| hp_voice_084 / weather / V07 | [startled] Ơ, mưa ào xuống rồi! Vào trú mau, ướt hết! | Mưa to rồi, vào trú thôi. |
| hp_voice_085 / weather / V14 | [excited] Lắng lên rồi kìa! Phố sáng bừng, thích nhể! | Lắng lên rồi. |
| hp_voice_086 / weather / V14 | [cheerfully] Hửng rồi đấy! Đi dạo được rồi, vui chưa! | Hửng rồi nhể. |
| hp_voice_087 / weather / V08 | [gasps] Khiếp, gió ngoài sông mạnh thế! Giữ mũ lại! | Gió sông mạnh khiếp. |
| hp_voice_088 / weather / V08 | [startled] Ô sắp bay kìa! Nắm chắc cán vào nhá! | Ô sắp bay kìa! |
| hp_voice_089 / weather / V13 | [sighs] Sương kín cả đường… đi thong thả thôi nhá. | Sương dày thế. |
| hp_voice_090 / weather / V13 | [curious] Mờ thế này, thấy đường không? Đi chậm lại đã. | Thấy đường không đấy? |
| hp_voice_091 / weather / V14 | [sighs] Nạnh quá! Vào chỗ kín gió ngồi một tí nào. | [sighs] Nạnh quá. |
| hp_voice_092 / weather / V14 | [exhausted] Gió lạnh thế lày… có cốc trà ấm thì tốt biết mấy! | Có mang áo không? |
| hp_voice_093 / weather / V13 | [annoyed] Nóng quá! Vào bóng cây nghỉ một tí thôi! | Nóng nhể. |
| hp_voice_094 / weather / V13 | [sighs] Oi quá nhể… cho tôi ngồi một nát, mệt quá! | Oi quá, nghỉ một nát đã. |
| hp_voice_095 / weather / V14 | [excited] Ôi, phố nên đèn rồi! Đẹp chưa kìa! | Phố nên đèn rồi. |
| hp_voice_096 / weather / V14 | [chuckles] Sáng đèn rồi, nhìn rõ hẳn! Đi cho chắc chân nhá. | Sáng đèn rồi nhể. |
| hp_voice_097 / weather / V07 | [gasps] Sấm đấy à?! Vào trong đã, đừng đứng ngoài nữa! | [startled] Sấm kìa! |
| hp_voice_098 / weather / V07 | [startled] Nghe sấm chưa? Tìm chỗ trú ngay thôi! | Vào trú thôi, sấm đấy! |
| hp_voice_099 / weather / V14 | [sighs] Mưa ngớt rồi… dưng mà đường còn ướt đấy nhá. | Ngớt rồi, dưng mà vẫn trơn. |
| hp_voice_100 / weather / V14 | [cheerfully] Tạnh rồi! Qua vũng cẩn thận, đừng mừng quá mà trượt! | Tạnh rồi, đường còn ướt đấy. |
| hp_voice_101 / weather / V08 | [chuckles] Ôi, bóng phố dưới nước đẹp nhể! Nhìn mà xem! | Bóng đèn dưới nước đẹp nhể. |
| hp_voice_102 / weather / V08 | [excited] Chụp góc này này! Bóng đèn in dưới nước đẹp quá! | Chụp bóng đèn dưới nước không? |
| hp_voice_103 / task / V13 | [curious] Giúp tôi một chuyến nhá? Mang gói này tới điểm hẹn. | Giúp tôi một chuyến nhá? Mang gói này tới điểm hẹn. |
| hp_voice_104 / task / V13 | [cheerfully] Nhờ bạn giao gói hàng này! Tôi đợi tin đấy nhá. | Nhờ bạn giao gói này tới điểm hẹn nhá. |
| hp_voice_105 / task / V13 | [excited] Đúng hàng rồi! Cảm ơn, nhẹ cả người! | Đúng hàng rồi, cảm ơn bạn nhá. |
| hp_voice_106 / task / V13 | [sighs] Nhận đủ cả rồi! Yên tâm nhá, cảm ơn nhiều! | Tôi nhận đủ rồi, cảm ơn nhiều. |
| hp_voice_107 / task / V07 | [cheerfully] Tiền công đây! Kiểm lại cho chắc nhá. | Tiền công đây, bạn đếm lại nhá. |
| hp_voice_108 / task / V07 | [chuckles] Xong việc rồi! Gửi bạn tiền công, cảm ơn nhiều! | Xong rồi, gửi bạn tiền công nhá. |
| hp_voice_109 / task / V08 | [laughs] Khá quá! Tiến bộ trông thấy rồi đấy! | [warmly] Ừ, làm quen tay rồi đấy. |
| hp_voice_110 / task / V08 | [excited] Chắc tay hơn hẳn! Thế mới giỏi chứ lị! | Chắc tay hơn hôm trước rồi nhỉ. |
| hp_voice_111 / task / V07 | [sighs] Chưa tiện à? Thế nhận việc sau, có sao đâu. | Chưa tiện à? Thế nhận việc sau, có sao đâu. |
| hp_voice_112 / task / V07 | [cheerfully] Thong thả thôi! Sẵn sàng rồi hẵng nhận nhá. | Cứ thong thả, lúc nào tiện thì nhận. |
| hp_voice_113 / task / V08 | [startled] Mưa rồi kìa! Giữ gói hàng khô giúp tôi nhá! | Mưa rồi, che gói hàng giúp tôi nhá. |
| hp_voice_114 / task / V08 | [curious] Gói này tránh nước đấy! Che kỹ được không, cảm ơn nhá. | Gói này kỵ nước, bạn che kỹ hộ tôi. |
| hp_voice_115 / task / V07 | [curious] Đến nơi, kiểm đúng người nhận đã nhá? Nhớ đấy! | Đến nơi nhớ hỏi đúng người nhận nhá. |
| hp_voice_116 / task / V07 | [cheerfully] Giao đúng điểm hẹn nhá! Tôi ở đây đợi tin vui! | Bạn giao đúng điểm hẹn nhá. Tôi đợi ở đây. |
| hp_voice_117 / task / V08 | [sighs] Cứ làm từ từ… tôi đợi được, đừng cuống. | Cứ làm từ từ, tôi đợi được, đừng cuống. |
| hp_voice_118 / task / V08 | [chuckles] Vội gì nào! Làm chắc tay là tôi mừng rồi. | Làm từ từ thôi, chắc tay là được. |
| hp_voice_119 / tutorial / V05 | [cheerfully] Nào, mình rời sân ga! Ra khỏi khu tàu trước nhé. | Mình ra khỏi khu tàu trước nhé. Rồi hẵng ra phố. |
| hp_voice_120 / tutorial / V05 | [excited] Ra khỏi khu tàu rồi! Dạo phố thôi, bạn ơi! | Ra khỏi khu tàu rồi, mình ra phố nhé. |
| hp_voice_121 / tutorial / V06 | [curious] Bạn thích dáng nào? Chọn đi, sau vẫn sửa được nhé. | Thích dáng nào thì chọn nhé. Sau vẫn sửa được mà. |
| hp_voice_122 / tutorial / V06 | [cheerfully] Chọn dáng xong rồi! Đi tiếp nào! | Chọn xong rồi à? Thế mình đi nhé. |
| hp_voice_123 / tutorial / V05 | [cheerfully] Tới vạch trước nhé! Rồi chạy một đoạn nào. | Mình tới vạch kia nhé. Rồi thử chạy một đoạn xem. |
| hp_voice_124 / tutorial / V05 | [laughs] Qua vạch cuối rồi! Bạn làm tốt lắm! | Qua vạch cuối rồi đấy, nghỉ tí đã. |
| hp_voice_125 / tutorial / V06 | [curious] Xoay góc nhìn lên nào! Thấy bảng ga trên cao chưa? | Ngước lên xem, thấy bảng ga trên kia không? |
| hp_voice_126 / tutorial / V06 | [excited] Thấy bảng ga rồi! Mình đi tiếp nhé! | Thấy bảng ga rồi nhỉ, mình đi tiếp nhé. |
| hp_voice_127 / tutorial / V05 | [cheerfully] Mở bản đồ nào! Đặt dấu tới Cô Mận nhé. | Mở bản đồ ra xem nhé. Đánh dấu chỗ Cô Mận ấy. |
| hp_voice_128 / tutorial / V05 | [chuckles] Đúng rồi, dấu tới Cô Mận! Làm tốt lắm! | Ừ, đúng chỗ Cô Mận rồi đấy. |
| hp_voice_129 / tutorial / V06 | [cheerfully] Nói chuyện với Cô Mận nhé! Rồi ngồi ghế đá nghỉ chân. | Ra nói chuyện với Cô Mận nhé. Rồi ngồi ghế đá nghỉ. |
| hp_voice_130 / tutorial / V06 | [sighs] Trò chuyện xong, nghỉ chân rồi… khỏe chưa nào? | Nói chuyện rồi, ngồi nghỉ rồi, đỡ mỏi chưa? |
| hp_voice_131 / tutorial / V05 | [curious] Thử vẫy tay chào xem nào? Mạnh dạn lên! | Thử vẫy tay chào người ta xem. |
| hp_voice_132 / tutorial / V05 | [laughs] Vẫy tay được rồi! Thân thiện quá đi! | Ừ, vẫy thế là người ta thấy rồi. |
| hp_voice_133 / tutorial / V06 | [cheerfully] Đạp xe qua hai mốc nhé! Nhớ theo đúng thứ tự. | Đạp xe qua hai mốc kia, theo thứ tự nhé. |
| hp_voice_134 / tutorial / V06 | [excited] Đủ cả hai mốc rồi! Giỏi lắm! | Qua đủ hai mốc rồi, ổn rồi đấy. |
| hp_voice_135 / tutorial / V05 | [cheerfully] Đi số tám, qua đoạn hẹp nhé! Rồi trả lời an toàn. | Mình thử đi số tám, qua chỗ hẹp nhé. Rồi trả lời mấy câu an toàn. |
| hp_voice_136 / tutorial / V05 | [chuckles] Xong bài lái và câu hỏi rồi! Tốt lắm, bạn ơi! | Đi được rồi, trả lời cũng đúng rồi đấy. |
| hp_voice_137 / tutorial / V06 | [cheerfully] Xe máy đi chậm thôi nhé! Rồi dừng trong ô nào. | Đi xe máy chậm thôi nhé. Tới ô kia thì dừng. |
| hp_voice_138 / tutorial / V06 | [excited] Vào đúng ô rồi! Dừng êm quá, giỏi ghê! | Dừng đúng trong ô rồi, được rồi đấy. |
| hp_voice_139 / tutorial / V05 | [curious] Sẵn sàng chưa? Nhận rồi giao đơn đầu tiên nhé! | Tiện thì nhận đơn đầu, mình mang đi giao nhé. |
| hp_voice_140 / tutorial / V05 | [laughs] Giao xong đơn đầu rồi! Cảm ơn bạn nhiều! | Giao xong đơn đầu rồi, cảm ơn bạn nhé. |
| hp_voice_141 / tutorial / V06 | [cheerfully] Có phiếu nhập môn rồi! Dùng phiếu ăn phở nhé. | Có phiếu nhập môn rồi. Mang đổi bát phở ăn nhé. |
| hp_voice_142 / tutorial / V06 | [excited] Dùng phiếu ăn phở xong rồi! Đi tiếp thôi nào! | Đổi phiếu ăn phở rồi, no chưa? |
| hp_voice_143 / tutorial / V05 | [curious] Chào hỏi nào! Dùng câu mẫu an toàn hoặc nói với Chị Yến nhé. | Muốn bắt chuyện thì dùng câu mẫu an toàn nhé. Hoặc ra nói với Chị Yến. |
| hp_voice_144 / tutorial / V05 | [chuckles] Xong phần chào hỏi rồi! Bạn làm tốt lắm! | Chào hỏi xong rồi, mình đi tiếp nhé. |
| hp_voice_145 / tutorial / V06 | [cheerfully] Đóng dấu ga trước nhé! Rồi mở hộ chiếu nào. | Ra ga đóng dấu trước nhé. Rồi mở hộ chiếu xem. |
| hp_voice_146 / tutorial / V06 | [excited] Có dấu ga rồi! Xem điểm còn lại thôi! | Có dấu ga rồi. Xem còn chỗ nào chưa đi nhé. |
| hp_voice_147 / story / V05 | [excited] Phố lên đèn rồi… câu chuyện bắt đầu đây! | Phố lên đèn rồi, mình đi một vòng nhé. |
| hp_voice_148 / story / V06 | [whispers] Chiếc ô vẫn còn đây… người quen sắp tới rồi. | [softly] Chiếc ô còn đây, người quen sắp tới rồi. |
| hp_voice_149 / story / V05 | [sighs] Xong việc rồi! Ngồi chill, nghe gió một lát nhá. | Xong việc rồi, ngồi chill một tí nhá. |
| hp_voice_150 / story / V06 | [cheerfully] Mai gặp lại ở góc phố nhá! Nhớ ghé đấy! | Mai gặp ở góc phố nhá, rảnh thì ghé. |

## Cờ STT cần nghe

| ID | Lời mong đợi | STT | WER |
|---|---|---|---:|
| casual_len_hp_voice_002_5cd376c5 | Chậm thôi! | Chum Toy | 100.0% |
| retake_casual_len_hp_voice_006_56381235 | Nhường chút nhá. | Nhường chút nha! | 33.3% |
| retake_casual_len_hp_voice_007_75fc023f | Còi vừa thôi. | Coi vừa thôi! | 33.3% |
| casual_len_hp_voice_009_c0495b9e | Xe kìa! | Sẽ kia. | 100.0% |
| casual_len_hp_voice_011_75d6d89e | Phóng khiếp thế! | Phong khiếp thế? | 33.3% |
| casual_len_hp_voice_012_2bbfbf32 | Đừng còi nữa mà. | Đừng coi nữa mà! | 25.0% |
| casual_len_hp_voice_017_c3c595e3 | Xe dừng kìa! | Xe rừng kia | 66.7% |
| retake_casual_len_hp_voice_019_f6adabab | Giời ơi, xe! | Rồi ơi xe! | 33.3% |
| casual_len_hp_voice_020_568203aa | Phóng gì khiếp thế! | Phong gì khiếp thế? | 25.0% |
| retake_casual_len_hp_voice_021_c56a4af4 | Đông thế lày. | Đông thế lại | 33.3% |
| casual_len_hp_voice_022_5607d60d | Kín cả lối rồi. | Kiên cả lối rồi! | 25.0% |
| retake_casual_len_hp_voice_025_2f4e5c1d | Sát lề nhá. | Sát lê nhá! | 33.3% |
| casual_len_hp_voice_029_501623f3 | [startled] Khoan lùi! | Quan Lui | 100.0% |
| retake_casual_len_hp_voice_031_42dd87a6 | Ui da! | Ui đạp | 50.0% |
| casual_len_hp_voice_038_3c7f159e | Nắng thế, không đội mũ à? | Nắng thế, không đổi mũ à! | 16.7% |
| casual_len_hp_voice_039_d29e30c2 | Ra sông hóng gió à? | Ra xung hóng gió à! | 20.0% |
| casual_len_hp_voice_042_82e1c9ef | Về à? Cẩn thận nhá. | Về cẩn thận nhá! | 20.0% |
| casual_len_hp_voice_043_34f77877 | Vẫn khoẻ chứ? | Vẫn khỏe chứ! | 33.3% |
| casual_len_hp_voice_044_2a25cc70 | Lâu rồi mới gặp nhể. | Lâu rồi mới gặp nhẹ | 20.0% |
| casual_len_hp_voice_048_c2d1e78b | Ghế trống đây, ngồi cho đỡ mỏi. | ghế trong đây, ngồi cho đỡ mỏi. | 14.3% |
| casual_len_hp_voice_050_8527ee01 | À, ra thế. Để tôi xem nào. | Dạ thế, để tôi xem nào | 28.6% |
| casual_len_hp_voice_051_09bafb4d | Cứ xem thong thả, ưng cái nào chưa? | Cứ xem thông thả, ưng cái nào chưa. | 12.5% |
| casual_len_hp_voice_052_6e04af80 | Chưa ưng thì xem thêm, tôi đợi được. | Chứ ưng thì xem thêm. Tôi đợi được. | 12.5% |
| casual_len_hp_voice_053_dc55c376 | Mai nại ghé nhá, mình chuyện tiếp. | Mai này ghé nhé! Mình chuyển tiếp! | 28.6% |
| retake_casual_len_hp_voice_054_253b53dd | [warmly] Ừ, về nhá. Đi đường cẩn thận. | Về nhá! Đi đường cẩn thận! | 14.3% |
| casual_len_hp_voice_059_e5cb5041 | Chuyện ấy tôi chưa rõ. Để hỏi hộ nhá. | Chuyện ấy tôi chưa rõ, để hỏi hộ nha. | 11.1% |
| casual_len_hp_voice_062_23b62d22 | Đỡ hẳn rồi, cảm ơn bạn nhiều. | Đỡ hành rồi! Cảm ơn bạn nhiều! | 14.3% |
| casual_len_hp_voice_067_dd59afdf | Đi đâu, tôi chở cho. | Đi đâu, tôi chờ cho | 20.0% |
| retake_casual_len_hp_voice_071_07f4fcf3 | Góc lày chụp đẹp đấy. | Gốt lầy chụp đẹp đấy! | 40.0% |
| casual_len_hp_voice_075_792b9ef4 | Ghé nghỉ chân đã. | Gây ní chân đá | 75.0% |
| casual_len_hp_voice_077_3d5458e8 | Dây câu sẵn rồi. | Đây câu sẵn rồi | 25.0% |
| retake_casual_len_hp_voice_081_0d525e51 | Xe về ga đây. | Xê bê gá đây! | 75.0% |
| retake_casual_len_hp_voice_086_b8185800 | Hửng rồi nhể. | Hừng rồi nghe! | 66.7% |
| casual_len_hp_voice_088_0eabc03a | Ô sắp bay kìa! | Sắp bay kìa! | 25.0% |
| casual_len_hp_voice_089_6a658e63 | Sương dày thế. | Sương giày thề | 33.3% |
| retake_casual_len_hp_voice_091_b728fd42 | [sighs] Nạnh quá. | Nành quá! | 50.0% |
| retake_casual_len_hp_voice_093_43a63305 | Nóng nhể. | Nóng nhé! | 50.0% |
| casual_len_hp_voice_094_5d615e98 | Oi quá, nghỉ một nát đã. | Ai quá, nghỉ một nát đã | 16.7% |
| retake_casual_len_hp_voice_096_ade88090 | Sáng đèn rồi nhể. | Sáng đen rồi nhé! | 50.0% |
| casual_len_hp_voice_097_b951abd7 | [startled] Sấm kìa! | Sẵn kìa! | 50.0% |
| casual_len_hp_voice_098_5c625d6a | Vào trú thôi, sấm đấy! | Vào chủ thôi, sấm đấy! | 20.0% |
| casual_len_hp_voice_100_76e0a73e | Tạnh rồi, đường còn ướt đấy. | Tạch rồi! Đường còn ướt đấy! | 16.7% |
| casual_len_hp_voice_101_f06421de | Bóng đèn dưới nước đẹp nhể. | Bóng đèn dưới nước đẹp nhè | 16.7% |
| casual_len_hp_voice_102_59c2d862 | Chụp bóng đèn dưới nước không? | Chục bóng đèn dưới nước không? | 16.7% |
| casual_len_hp_voice_109_e2b5b085 | [warmly] Ừ, làm quen tay rồi đấy. | Gừ! Làm quen tay rồi đấy! | 16.7% |
| casual_len_hp_voice_112_c1c3fcc9 | Cứ thong thả, lúc nào tiện thì nhận. | Cứ thông thả, lúc nào tiện thì nhận. | 12.5% |
| casual_len_hp_voice_114_c6e33d8f | Gói này kỵ nước, bạn che kỹ hộ tôi. | Gói này kỹ nước, bạn che kỹ hộ tôi | 11.1% |
| casual_len_hp_voice_117_4e73d6dc | Cứ làm từ từ, tôi đợi được, đừng cuống. | Cứ làm từ từ, tôi đợi được, đừng cuốn | 11.1% |
| casual_len_hp_voice_120_57ebf33e | Ra khỏi khu tàu rồi, mình ra phố nhé. | Gia khỏi khu tàu rồi, mình ra phố nhé. | 11.1% |
| casual_len_hp_voice_129_4a1aa590 | Ra nói chuyện với Cô Mận nhé. Rồi ngồi ghế đá nghỉ. | Ra nói chuyện với cô Mận nhé, rồi mồi ghế đá nghỉ. | 8.3% |
| casual_len_hp_voice_130_83fc9b07 | Nói chuyện rồi, ngồi nghỉ rồi, đỡ mỏi chưa? | Nói chuyện rồi, môi nghỉ rồi, đỡ mỏi chưa? | 11.1% |
| casual_len_hp_voice_132_5e3717fa | Ừ, vẫy thế là người ta thấy rồi. | Ừ, vậy thế là người ta thấy rồi. | 12.5% |
| retake_casual_len_hp_voice_134_d226c0e3 | Qua đủ hai mốc rồi, ổn rồi đấy. | Qua đủ 2 mốc rồi, ổn rồi đấy! | 12.5% |
| casual_len_hp_voice_135_72a3616c | Mình thử đi số tám, qua chỗ hẹp nhé. Rồi trả lời mấy câu an toàn. | Mình thử đi số 8, qua chỗ hẹp nhé, rồi trả lời mấy câu an toàn. | 6.2% |
| casual_len_hp_voice_145_e503a610 | Ra ga đóng dấu trước nhé. Rồi mở hộ chiếu xem. | Saga đóng dấu trước nhé, rồi mở hộ chiếu xem. | 18.2% |
| casual_len_hp_voice_148_6b1e509c | [softly] Chiếc ô còn đây, người quen sắp tới rồi. | Trước ô còn đây, người quen sắp tới rồi. | 11.1% |
| casual_len_hp_voice_150_a89b6a69 | Mai gặp ở góc phố nhá, rảnh thì ghé. | May gặp ở góc phố nhé, dành thì ghé | 22.2% |
