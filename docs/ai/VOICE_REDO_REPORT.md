# VOICE-REDO — 27/10/2026

Đã tạo và đóng gói bản thay thế để chủ dự án nghe duyệt. **V13/V14 vẫn chỉ phụ đề**, V05–V08 tiếp tục phát. Commit cổng riêng: `aa368773`; không bật lại hai vai, không push/deploy.

## Giọng và casting

Tạo lại **30 câu V13 + 40 câu V14**, giữ nguyên chữ thoại, ID, nhóm và chữ phụ đề VI/EN. Model `eleven_v3`, language `vi`, qua `tools/ai/ai33.mjs`; khóa chỉ đọc từ tệp, không ghi trong Git. Tham số gửi: stability 0,5, similarity_boost 0,75, style 0; chưa có bằng chứng ai33 chuyển tiếp đầy đủ các settings này.

| Vai | 3 ứng viên, cùng 3 câu mỗi người | WER chuẩn hóa trung bình | Giọng chọn |
|---|---|---|---|
| V13 | Bob / Minh Dang / Hùng | 38,10% / 0% / 3,03% | Hùng — `elevenlabs_oeKUzII6QxB7vwV6fpNJ` |
| V14 | An / Linh / Nguyen Nhung | 17,78% / 6,67% / 17,78% | Linh — `elevenlabs_uvbatWHVYbcsrr3H6hIy` |

V13 thử các ID 002/048/103; V14 thử 004/044/100. Hùng có catalog nam Việt Bắc, âm sắc ấm/sâu và biểu cảm linh hoạt; phần kiểm tra lời gần Minh Dang, ưu tiên mô tả hội thoại có cảm xúc. Linh có catalog nữ Việt Bắc, trung niên, nhịp tự nhiên; ít sai khác nhận dạng hơn hai ứng viên nữ còn lại. Bob bị gắn cờ lệch lời ở câu dài. Hồ sơ đầy đủ: `docs/ai/voice-redo-candidates.json`, `voice-redo-casting.json`.

**Giới hạn chưa khép:** không có công cụ nghe trực tiếp trong phiên này. Lựa chọn trên dựa vào catalog và Faster-Whisper medium CPU int8 độc lập, không prompt; chưa xác nhận bằng tai tuổi ông 65–75, tuổi bà của V14, sắc Hải Phòng hoặc hết ngữ điệu nước ngoài. Cả hai giọng chọn chỉ có nhãn `middle_aged`, không có chứng nhận già. WER đã chuẩn hóa phương ngữ, không chứng minh phát âm chuẩn từng âm hay cảm xúc. Danh sách cờ từng clip được giữ ở `ai33/pilot/voice_redo/selected-qa.json`. Bản thay thế chưa được coi là nghe duyệt.

Kịch bản gốc có **14 câu đổi n/l có chủ ý**. Để giữ nguyên chữ thoại theo đề, các câu này vẫn được đọc đúng chữ đã viết; vì vậy yêu cầu tuyệt đối không pha n/l chưa thể đồng thời đạt với yêu cầu giữ nguyên chữ. Không tự sửa kịch bản.

## Tệp nghe thử

Thư mục: `C:/Users/Admin/hp-world-work/phaseD/qa/voice-redo-send/`.

- `V13_moi.mp3`, `V13_cu.mp3`: cùng ID 002/048/075/089/104.
- `V14_moi.mp3`, `V14_cu.mp3`: cùng ID 004/044/064/078/100.
- Mỗi file 5 câu, ngắt thêm đúng 0,7 giây. `timeline.json` lưu chữ và mốc thời gian. Bản cũ lấy từ blob của SHA audio gốc, không phải bản v1 xa hơn.

## Đóng gói và kiểm tra

Hậu kỳ giữ chuẩn các vai khác: cắt lặng, đệm 40 ms, compressor, loudnorm hai lượt, mono 48 kHz, Opus 32 kb/s và MP3 128 kb/s; nhiều câu có căn cue và chèn khoảng ngắt tối thiểu 0,3 giây. Mỗi clip chọn được đối chiếu task → voice ID → master → SHA256 → provenance. Kết quả cuối và SHA storage ở `docs/ai/voice-redo-validation.json`.

Các binary chỉ commit local nhánh `assets-storage`, SHA **`2a4e1d3905dfa22c0ab415e413c5ffbee2bf737e`**; catalog/provenance commit nhánh `voice-redo`. Giữ toàn bộ cây asset hiện có, chỉ thay 140 OGG (70 full + 70 lite); 141 entry khác, gồm V05–V08/nhạc/SFX/ambience, giữ nguyên metadata và hash. `package_audio.mjs --voice-overrides=...` dùng blob ghim cho mọi entry không thay để tránh mã hóa lại nhạc.

Đối chiếu 70/70 task/master/provenance/hash đạt; hai định dạng đạt **−16,64…−15,84 LUFS**, true peak tối đa **−1,76 dBTP**. ASR còn **29 cờ/70 clip**, WER chuẩn hóa trung bình 15,68%; đây là danh sách cần nghe, không phải chứng nhận 41 câu còn lại phát âm hoàn hảo. Kiểm thử gate/audio **18/18 đạt**; `check_assets` kiểm **422/422 audio**, horizon và toàn bộ GLB full/lite, exit **0**, `==> ĐỦ`. Kiểm tra cuối: `python tools/ai/voice-redo-verify.py`, `node --test tests/audio.test.mjs tests/voice_production_gate.test.mjs` và `node tools/check_assets.mjs`. Trạng thái và số đo ghi trong JSON validation; log check_assets ở `C:/Users/Admin/AppData/Local/Temp/voice-redo-check-assets-final.log`.

Phí tổng lượt này: **3.343 credit / 156 task**, gồm casting đầu lỗi Unicode 228, casting đúng 507, render ban đầu 1.596, 40 câu Linh 836 và 10 retake 176. Casting đầu mất dấu khi truyền PowerShell → Python, đã loại hoàn toàn khỏi đánh giá. Toàn bộ prompt render dùng JSON UTF-8 từ kịch bản. Các take chưa chọn vẫn giữ nguyên trong ledger. Chỉ chọn retake cùng voice ID khi WER thấp hơn, không trộn giọng giữa các câu.

## Tiếp tục hoặc bật sau khi duyệt

Không chạy lại tạo từ đầu. Các job/result ở `ai33/pilot/voice_casual/voice-redo-*.json`; tuyển chọn và master cuối ở `ai33/pilot/voice_redo/`. Bộ chọn cuối được cô lập, không sửa tuyển chọn v2/casual dùng chung.

```powershell
python tools/ai/voice-redo-select.py
python tools/ai/voice-redo-master.py
node tools/package_audio.mjs C:/Users/Admin/hp-world-work/ai33 --voice-overrides=C:/Users/Admin/hp-world-work/ai33/pilot/voice_redo/package-overrides.json
python tools/ai/voice-redo-verify.py
```

Chỉ sau khi chủ dự án đã nghe và duyệt bản mới, bật từng vai:

```powershell
node tools/voice_production_toggle.mjs --enable-role=V13
node tools/voice_production_toggle.mjs --enable-role=V14
node --test tests/audio.test.mjs tests/voice_production_gate.test.mjs
node tools/check_assets.mjs
```
