# B3 — âm thanh thành phố, thí điểm nội bộ

Weather A4 đã gộp ở `be535e5b`; kế hoạch được duyệt và commit ở `9b709bfe`.

Chạy game từ localhost với `?audioPilot=1`. Trên origin khác, cờ này không có tác dụng. Không bật production, không push và không phát hành. Tệp nhị phân nằm trên nhánh `assets-storage`; bản sao local chỉ phục vụ QA và bị gitignore. `js/audio_catalog.js` và `content/audio/manifest.json` ghim SHA riêng, không đổi SHA GLB.

## Hành vi

- Nhạc: 05–10 sáng, 10–18 chiều, 18–23 tối, còn lại đêm; nhiệm vụ ưu tiên hơn mưa/sương, rồi tới giờ. Hai deck MediaElement streaming, equal-power fade 5 giây, trời ổn định 20 giây, giữ bài 60 giây; nhiệm vụ chuyển sau 1 giây. Một bài mỗi pool trong pilot nên lặp bản đã biên tập. Stinger chờ hết lời, hồi chiêu 3 giây.
- Giọng: chọn đúng `ideaId`/`variant` đời thường v3; không lặp liền, chỉ một câu foreground, ưu tiên nhập môn > nhiệm vụ > phản xạ > phố. Hồi chiêu người nói 20 giây, khoảng trống phố tối thiểu 8 giây; lời quan trọng có thể cắt bark. Nguồn HRTF đặt theo tọa độ thế giới, listener theo người chơi/hướng camera. Phụ đề VI/EN dùng SRT cuối, đổi ngôn ngữ ngay; mute voice vẫn giữ phụ đề. Giọng làm nhạc giảm 8 dB, attack 100 ms/release 800 ms.
- NPC cố định giữ vai giọng; thiếu tổ hợp tình huống/giọng thì không mượn giọng người khác. Không lấy lời rao phở cho quán bánh đa hoặc lời gọi xe cho hàng hoa. Rig hiện có khuôn mặt nhưng chưa có miệng/jaw/morph; có hook `mouthOpen` để hoạt động khi rig hỗ trợ, không giả nhận đã nhép môi trên rig hiện tại.
- Móc hiện có: va chạm người/xe, suýt va, bị chắn/còi, chào đi ngang, lời mời nghỉ chân, bình luận mưa, mở hội thoại, nấu ăn/hoàn thành, lên/xuống xe, phanh, bước chân khô/ướt, tiếp đất và UI/địa danh. RPM, slip, ổ gà, chim/dế/gió giữ thủ tục. Nền chuyển theo cảng/ga/chợ/phố, giảm về đêm và dưới mái; mưa thay noise khi tệp đã sẵn sàng.
- Nhánh env5 chưa chứa gameplay nghề/nhập môn Đợt 3. `audio_game.js` nhận gamehooks `audioEvent`, `task`, `tutorial` để các module đó nối đúng sự kiện khi gộp vào, không giả tạo tiến độ nghề/nhập môn. Cổng task hỗ trợ accept/delivery/reward/level/decline/rain/destination/help; tutorial T0–T13 open/confirm; toàn bộ bảng PROPOSAL có `audio.event(event, position)`.
- Bốn thanh âm lượng và tiết kiệm dữ liệu lưu ở `hp.audio.v1`, nút tổng cũ vẫn hoạt động. Hỏng localStorage trở về mặc định. Có compressor bảo vệ mức tổng; chưa khẳng định true-peak của toàn cảnh bằng phép đo loudness độc lập.

## Tải và nguồn

211 nội dung: 8 nhạc, 150 giọng, 47 SFX, 6 nền. Full **15.735.789 byte**; lite **10.516.602 byte**. Nhạc lite Opus stereo CBR 64 kb/s; full giữ bản nguồn. Clip/nền decode ở 24 kHz trên TIER0/1, sample rate context trên TIER2/3. Music dài không decode toàn bài vào PCM.

Trần PCM 8/16/32/48 MiB theo TIER0/1/2/3; LRU tính cả reservation đang decode, không đẩy buffer đang phát ra khỏi cache; tối đa hai fetch/decode đang chờ, không prefetch catalog. Không tạo cache đĩa riêng; fetch clip dùng no-store. Tệp lỗi backoff 60 giây, timeout 8 giây, kiểm bytes/SHA-256 trước decode; nguồn thủ tục tiếp tục khi file hỏng. Tab ẩn hủy fetch/câu cũ, dừng nguồn ngắn và pause stream; trở lại không phát dồn bark. Music MediaElement timeout 10 giây.

PCM instrumented là AudioBuffer do mixer quản lý, không đo được bộ đệm giải mã riêng của MediaElement/driver. Frame p50/p95 dùng rAF ở chế độ có VSync; không suy chênh GPU time riêng của audio từ các số này.

Tính từ kích thước tệp, trường hợp khởi đầu lớn nhất một bài + một nền là **1.430.864 byte** ở TIER0/1 và **2.264.520 byte** ở TIER2/3, chưa tính clip theo thao tác. Đây là envelope catalog, không phải số truyền mạng thực. QA ghi ResourceTiming và PCM resident riêng; tổng bytes của cả lượt QA có đổi bài/thoại không phải tải đầu.

`content/audio/provenance.jsonl` giữ task/take cuối, model/upstream/quyền pilot và nguồn CC0/tác giả/hash/biến đổi; không chép payload/key/URL download có query hoặc đường dẫn máy cá nhân. Nhãn nghe duyệt/quyền thương mại vẫn giữ đúng thực tế nguồn; phê duyệt tích hợp không được coi là chứng minh giọng Hải Phòng hay kiểm định nghe.

Đóng gói offline: `node tools/package_audio.mjs <ai33 directory>`; tool không gọi dịch vụ, không tiêu credit, không push. Git index tạm + compare-and-swap bảo vệ nhánh storage khi có tác vụ song song. Chạy `node tools/check_assets.mjs` kiểm cả full/lite audio theo hash và GLB cũ. Pages từ chối audio binary trên nhánh mã và catalog lệch manifest.

## Kiểm chứng

`qa/audio/run.sh` dùng cổng 9934 và gpulock cho từng GPU, cùng `.sh` theo lô để giữ khóa cho ảnh/perf/diag. Server có trap dừng; Chrome được đóng bằng finally. Kết quả tổng hợp: `qa/audio/results.json`; ảnh/video gốc ngoài Git tại `../audio_qa/`.

Các test CPU bao gồm ranh giờ/ưu tiên, cài đặt lỗi, hồi chiêu, biến thể, khóa production, tải lỗi/backoff/dedup, giới hạn PCM, buffer đang phát, decode hoàn tất sau dispose và catalog/phụ đề v3. Regression âm xe cũ giữ API `stats()`; thông tin mới ở `fileStats()`.

Lượt QA đầu phát hiện worktree thiếu GLB local (404 hoa/Lê Chân), không phải lỗi audio. Đã trích đúng blob GLB từ SHA ghim để chạy lại; không thay asset/code GLB. Xem kết quả cuối để phân biệt lượt thử với cổng đã qua.

Kết quả cuối: Pages/wave7/audio/weather **87 đạt, 1 bỏ qua, 0 lỗi**; audio xe cũ **7/7**; node --check **18 tệp**; check_assets **422 hash audio** và đủ GLB full/lite. Full TIER3 và lite TIER1 chạy trên **Radeon 890M**, cả hai diag **0 lỗi JS**, frame p50/p95 khoảng **16,7/16,8 ms** khi bật âm. Tải đầu thực: full **1.838.031 B**, lite **1.208.001 B**; PCM cuối lượt full **16.949.224 B**, lite **5.578.256 B**, dưới trần tương ứng. Probe decode cùng nền mưa + câu dài nhất + stinger: TIER0/1 **4.822.080 B**, TIER2/3 **9.644.160 B**, không lỗi.

Đã xem ảnh full/lite và ảnh RTX ban đầu; sửa phụ đề tự tránh hộp thoại. Log full có `music-rain → music-quest → music-rain → music-mist`. Video `../audio_qa/full/game-audio.webm` và bản lite dài khoảng 7,95 giây, VP8 + Opus stereo 48k, kiểm decode/âm khác0 bằng ffprobe/volumedetect. Video/ảnh nặng giữ ngoài Git, kết quả và log sự kiện nằm trong `qa/audio/results.json`.

**Hạn chế GPU:** lượt RTX4060 đầu có frame p95 16,8ms nhưng lỗi fixture GLB, không dùng làm cổng cuối. Khóa RTX sau đó do tác vụ hành trình truyện khác giữ lâu; không can thiệp tiến trình/khóa đó. `qa/audio/full_igpu.sh` chạy lại full an toàn trên iGPU và ghi đúng GPU thật; chưa có lượt RTX hoàn chỉnh sau sửa fixture. Server9934/9935/9936 và Chrome của gói đã dừng; ổ C còn hơn51GB. Không push/phát hành hoặc tiêu thêm credit AI.
