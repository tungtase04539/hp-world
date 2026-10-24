# Nghe NPC v2 — ElevenLabs v3 có cảm xúc

Chốt 2026-10-24T06:20:55.932099+00:00. Đã tạo/hậu kỳ **150/150 câu, 300 OGG/MP3**, toàn bộ ElevenLabs v3; giữ nguyên nhóm **32/30/20/20/16/28/4**. Đây là bản thí điểm chờ nghe duyệt; **chưa xác nhận ngữ điệu Hải Phòng hoặc tuổi giọng bằng nghe thực tế**.

## Hai bản nghe

- [reel_voice_v2.mp3](C:/Users/Admin/hp-world-work/ai33/pilot/reel_voice_v2.mp3): đủ 150 câu, **09:10.38**, theo thứ tự ID/nhóm.
- [reel_voice_AB.mp3](C:/Users/Admin/hp-world-work/ai33/pilot/reel_voice_AB.mp3): **00:55.32**, 8 cặp **cũ → mới**, cùng ID/tình huống, lời đã được biên tập lại. Nghỉ 0,75 giây trong cặp, 1,25 giây giữa cặp; không tăng tốc/cắt lời.
- [reel_casting_v2.mp3](C:/Users/Admin/hp-world-work/ai33/pilot/reel_casting_v2.mp3): 6 vai mới theo thứ tự nam trẻ, nữ trẻ, nam trung niên, nữ trung niên, nam già, nữ già.
- [Bản cũ](C:/Users/Admin/hp-world-work/ai33/pilot/voice_v1/reel_voice.mp3), [LISTEN cũ](C:/Users/Admin/hp-world-work/ai33/pilot/voice_v1/LISTEN.md). Audio/metadata gốc được giữ tại `voice_v1/`; các liên kết lịch sử trong LISTEN cũ tính từ thư mục pilot ban đầu.

Hai reel đo sau mã hóa đạt **−15,99 và −16,02 LUFS**; hiệu chỉnh gain chung cho toàn reel, cả phần cũ/mới trong A/B dùng cùng gain.

Chép hai reel và LISTEN này lên điện thoại để nghe. File từng câu hiện ở `voice/` và `voice_v2/voice/`; kịch bản VI/EN đã cập nhật tại [script.json](C:/Users/Admin/hp-world-work/ai33/pilot/script.json).

## Chỉ số biểu cảm trước/sau

Trung vị trên **cùng 150 ID**, audio MP3 đã hậu kỳ bằng cùng quy trình. Tốc độ từ dùng 8 cặp trong reel A/B; các hàng còn lại dùng 150 clip mỗi bộ.

| Chỉ số | Cũ | Mới | Thay đổi |
|---|---:|---:|---:|
| F0 SD, Hz | 38.721 | 55.792 | +44.1% |
| F0 SD, bán cung | 3.589 | 4.145 | +15.5% |
| F0 P95−P5, bán cung | 11.396 | 12.670 | +11.2% |
| Cường độ P95−P5, dB | 20.326 | 22.043 | +8.4% |
| Nhịp bao âm CV, 150 clip | 0.223 | 0.317 | +42.3% |
| Tốc độ từ CV, 8 cặp A/B | 0.326 | 0.475 | +45.4% |

Praat-parselmouth trên CPU: F0 autocorrelation bước 10 ms, 65–600 Hz, bỏ khung không hữu thanh; SD Hz và SD bán cung quanh trung vị từng clip; dải P95−P5 giảm ảnh hưởng ngoại lệ. Cường độ chỉ giữ khung trong 35 dB so với đỉnh và trên 30 dB. Nhịp bao âm: đỉnh RMS làm trơn, cửa sổ 0,75 s/bước 0,25 s, CV trên cửa sổ có sự kiện; đây là **proxy**, không phải đếm âm tiết chuẩn. Tốc độ từ: nghịch đảo thời lượng từ có timestamp Faster-Whisper, bỏ từ dưới 30 ms, lấy CV trong clip.

Các đại lượng mô tả độ biến thiên âm học, **không phải bộ phân loại cảm xúc hay chứng nhận thanh điệu**. Bộ mới đổi cả lời, giọng và thẻ; không quy toàn bộ chênh lệch cho stability. [CSV đủ 150 cặp](C:/Users/Admin/hp-world-work/ai33/pilot/voice_v2/expressiveness-before-after.csv), [đo cũ](C:/Users/Admin/hp-world-work/ai33/pilot/voice_v2/acoustic-old.json), [đo mới](C:/Users/Admin/hp-world-work/ai33/pilot/voice_v2/acoustic-new.json).

## Sáu vai được chọn

Tất cả ID dưới đây được gửi với tiền tố `elevenlabs_`, FormData `model_id=eleven_v3`, `similarity_boost=0.75`, `style=0`. Cột stability là **giá trị gửi**, chưa có bằng chứng ai33 chuyển tiếp nó tới upstream.

| Vai / giọng | Câu | Tuổi/giới theo catalog | ID sau tiền tố | Stability gửi | Sắc giọng theo metadata |
|---|---:|---|---|---:|---|
| V05 / Khải Lotis | 20 | young, male | `9KM1cGGyC93zv9n4CkYl` | 0 | northern |
| V06 / Yuna | 20 | young, female | `aHC3XZOMg3HZuXVYK6hy` | 0.5 | northern |
| V07 / Hiếu Trần | 20 | middle_aged, male | `WVkYyTxxVgMOsw1IIVL0` | 0 | northern |
| V08 / Mai Hoàng | 20 | middle_aged, female | `szlbmCOTZzG1seZ82nZs` | 0.5 | standard; northern unverified |
| V13 / Eldrin | 30 | old, male | `LvmvHEBEmMJBJw9UuhwO` | 0.5 | multilingual character; northern unverified |
| V14 / Chieko | 40 | old, female | `xE6NbKmUvY3BhBzNAYsV` | 0.5 | multilingual character; northern unverified |

Tra `/v3/voices` với provider ElevenLabs, Vietnamese/vi, locale vi-VN, accent northern, use_case conversational/characters_animation; tìm thêm expressive/elderly và đọc descriptives/description; đối chiếu đủ 318 bản ghi của truy vấn vi/vi-VN. Loại giọng chỉ thiên narrator/news khỏi tuyển chọn chính. Mỗi vai có hai ứng viên casting. Khải/Yuna/Hieu Tran khớp lời tốt hơn ứng viên; Mai Hoàng cùng WER 0 nhưng dải cao độ lớn hơn; Eldrin ít lệch hơn Gerald; Chieko được ưu tiên theo mô tả vai bà trong hội thoại thay vì ứng viên thiên kể chuyện; đây là suy luận từ catalog, chưa nghe xác nhận tuổi.

**Khoảng trống casting:** không tìm được giọng nữ Việt lớn tuổi + miền Bắc được catalog xác nhận. Mai Hoàng chỉ gắn `standard`; Eldrin và Chieko là character lớn tuổi đa ngôn ngữ, **không được chứng nhận giọng Bắc/HP**. Nhãn tuổi và nội dung mô tả không thay việc nghe xem có già thật. [Catalog/casting](C:/Users/Admin/hp-world-work/ai33/pilot/voice_v2/selected-voices.json), [12 mẫu casting và 4 probe cấu hình](C:/Users/Admin/hp-world-work/ai33/pilot/voice_v2/casting-settings.json.results.json).

## A/B 12 × 2 × 2

48 clip, 12 tình huống giao thông/chào/rao/thời tiết/giao việc/truyện × Khải/Yuna × stability 0/0,5; cùng text trong mỗi bộ bốn, style 0. Faster-Whisper medium CPU int8, không prompt lời mong đợi; chuẩn hóa NFC/dấu câu, nhá≈nhé, nhể≈nhỉ, N/L **chỉ cặp đã đánh dấu**, tr≈ch, gi≈d, s≈x; giữ dấu thanh khác.

| Giọng | Stability gửi | WER TB đã chuẩn hóa | F0 SD bán cung TB | Dải cường độ TB | CV tốc độ từ TB |
|---|---:|---:|---:|---:|---:|
| Khải | 0 | 4.75% | 4.039 | 24.965 | 0.514 |
| Khải | 0.5 | 7.64% | 4.427 | 25.037 | 0.549 |
| Yuna | 0 | 7.55% | 2.619 | 30.399 | 0.430 |
| Yuna | 0.5 | 7.55% | 3.112 | 29.827 | 0.481 |

Chọn Khải/0 vì ít lệch text hơn; Yuna/0,5 vì WER ngang nhau và cao độ/nhịp biến thiên hơn. Các vai còn lại dùng cấu hình cùng giới hoặc Natural cho vai già để ưu tiên lời rõ; **chưa phải phép thử đủ cả sáu giọng × stability**. Không có lặp thống kê cho từng ô, nên đây là lựa chọn thí điểm, không phải kiểm định nhân quả.

## Kiểm tra thông số v3 và phản hồi ai33

Nguồn chính chủ: [hướng dẫn v3](https://elevenlabs.io/docs/best-practices/prompting), [best practices hiện tại](https://elevenlabs.io/docs/overview/capabilities/text-to-speech/best-practices), [voice settings của ElevenLabs](https://github.com/elevenlabs/skills/blob/main/text-to-speech/references/voice-settings.md). Hướng dẫn mô tả Creative biểu cảm hơn nhưng dễ thêm lời, Natural cân bằng, Robust ổn định hơn và ít theo chỉ dẫn. Thử ba mốc 0/0,5/1 theo quy ước Creative/Natural/Robust; **ánh xạ/chuyển tiếp thực tế qua ai33 chưa được echo xác nhận**.

Ngoài A/B có 4 probe cùng câu/giọng/seed gửi 42, thử style 0,6 và stability 1:

| Stability gửi | Style gửi | WER | F0 P95−P5 | Dải cường độ |
|---|---:|---:|---:|---:|
| 0 | 0 | 33.33% | 11.230 | 22.094 |
| 0.5 | 0 | 22.22% | 11.208 | 20.582 |
| 1 | 0 | 22.22% | 25.344 | 21.840 |
| 0.5 | 0.6 | 33.33% | 12.264 | 21.175 |

Ai33 nhận các request, trả audio `done` và `metadata.data.model_id=eleven_v3`. Task/full không trả voice_settings. UI công khai của ai33 không gửi voice_settings ở luồng TTS chung; metadata model trong UI còn ghi `can_use_style=false`, khác tài liệu settings tổng quát của upstream. Kết quả không có xu hướng đơn điệu theo stability; hash khác nhau không chứng minh seed/settings được dùng. Vì vậy **không khẳng định ai33 đã áp dụng stability/style**; chọn style 0, ghi đúng giá trị gửi và dựa thêm vào giọng, lời và thẻ. [Bằng chứng UI](C:/Users/Admin/hp-world-work/ai33/pilot/voice_v2/ai33-settings-evidence.json), [task/full](C:/Users/Admin/hp-world-work/ai33/pilot/voice_v2/settings-full-response.json), [probe thực](C:/Users/Admin/hp-world-work/ai33/pilot/voice_v2/casting-settings.json.results.json).

## Kịch bản, thẻ và kiểm phát âm

150 câu viết lại; 1–2 thẻ/câu, không tục, có giật mình/bực nhẹ, rao sôi nổi, chào tươi, than thời tiết và cười khi khen. Thông tin nhập môn/nhiệm vụ được giữ rõ; nhập môn không pha N/L. Có 22 câu N/L có chủ ý, mỗi câu một từ. `chill` G01 chỉ ở câu 149, người bạn địa phương 24 tuổi; vai hướng dẫn nhập môn và người lớn không dùng tiếng lóng.

`[startled]` ×11, `[annoyed]` ×10, `[gasps]` ×6, `[curious]` ×20, `[chuckles]` ×16, `[cheerfully]` ×37, `[sighs]` ×18, `[shouting]` ×6, `[excited]` ×22, `[exhausted]` ×2, `[laughs]` ×6, `[whispers]` ×1.

Đối chiếu **150/150** bằng Faster-Whisper medium CPU int8, beam 5, không initial_prompt/condition_on_previous_text. Audio không dùng GPU; tiến trình phân tích/mastering ưu tiên Idle, 1–2 luồng cho mỗi bộ STT. Thử small được lưu riêng và loại khỏi QA cuối.

**82/150 khớp text đã chuẩn hóa; 68 cờ cần nghe, WER trung bình 6.44%.** Cờ gồm khác cảm thán/từ gần âm/lỗi ASR; không đồng nghĩa 68 clip chắc chắn phát âm sai. Hai transcript bất thường ở take đầu 049/093 đã bị loại bằng retake. Có 9 retake bổ sung, chọn 6; câu 022 thử tối đa 4 take, 080 tối đa 3, còn lại tối đa 2. Ba câu 022/080/093 được rút gọn giữ ý để làm rõ lời. [QA từng câu/take chọn](C:/Users/Admin/hp-world-work/ai33/pilot/voice_v2/selected-qa.json), [cờ và tổng hợp](C:/Users/Admin/hp-world-work/ai33/pilot/voice_v2/summary.json).

| Vai | Khớp text | Cờ nghe lại |
|---|---:|---:|
| V05 | 18/20 | 2 |
| V06 | 12/20 | 8 |
| V07 | 12/20 | 8 |
| V08 | 13/20 | 7 |
| V13 | 13/30 | 17 |
| V14 | 14/40 | 26 |

Hậu kỳ: cắt lặng đầu/cuối, giữ đệm 40 ms, compressor và loudnorm hai lượt như bộ cũ, 48 kHz mono, OGG Opus 32k + MP3 128k. Đo sau mã hóa: **-16.65…-15.57 LUFS**, true peak cao nhất **-1.38 dBTP**; đủ 300 tệp có SHA256. [Report hậu kỳ](C:/Users/Admin/hp-world-work/ai33/pilot/voice_v2/postprocess-report.json).

## Mốc 8 cặp A/B

| ID | Cũ | Mới |
|---|---|---|
| hp_voice_001 | 00:00.00–00:01.64 | 00:02.39–00:05.69 |
| hp_voice_003 | 00:06.94–00:09.02 | 00:09.77–00:13.39 |
| hp_voice_033 | 00:14.64–00:17.01 | 00:17.76–00:19.90 |
| hp_voice_063 | 00:21.15–00:22.94 | 00:23.69–00:26.50 |
| hp_voice_083 | 00:27.75–00:30.15 | 00:30.90–00:33.92 |
| hp_voice_109 | 00:35.17–00:37.80 | 00:38.55–00:40.87 |
| hp_voice_124 | 00:42.12–00:44.65 | 00:45.40–00:47.50 |
| hp_voice_148 | 00:48.75–00:51.14 | 00:51.89–00:55.32 |

## Credit và hồ sơ

**13,051/25,000 credit gross**, 227 task; gồm **248 credit của bốn probe đầu bị lỗi mã hóa PowerShell**, đã loại khỏi dữ liệu A/B/chọn giọng. Không trừ refund giả định. Số dư API cuối 923.583; queue kiểm đủ 511 task, **0 đang chạy** lúc chốt; reservation của bộ v2 bằng 0. Sổ budget cũ có thể còn giữ chỗ cho STT đời trước đã hoàn tất trên server, không tính thành phí v2.

Không gửi with_transcript; tối đa 8 task tổng, lượt chính dùng 5 chỗ vì lúc đầu còn 3 STT cũ. Các TTS mới đều done, không cần salvage/xóa. Mọi tạo/tải/chi phí qua `tools/ai/ai33.mjs`; key chỉ do client đọc từ `C:/Users/Admin/.ai33/key`. `requests.jsonl`, `provenance.jsonl`, `spend.jsonl`, `downloads.jsonl` ở thư mục ai33 cha; request/response/audio không commit.

Tái lập: `voice_v2/production.json` + `voice-v2-run.mjs` ghi ID và chống gửi trùng; `measure-production.py`, `acoustic.py`, `select-retakes.py`, `build-reels.py`, `normalize-reels.py`, `summarize.py` ở `voice_v2/`. Dùng hồ sơ v2 khi tiếp tục; các resume script đời trước giữ bối cảnh v1. [Summary](C:/Users/Admin/hp-world-work/ai33/pilot/voice_v2/summary.json). Không tích hợp game, không push/phát hành.


Bản nguồn được commit: [script](voice-v2-script.json), [voices](voice-v2-voices.json), [summary](voice-v2-summary.json), [150 cặp đo](voice-v2-metrics.csv). Các liên kết hồ sơ khác trong bản này tính từ thư mục pilot nêu trên.
