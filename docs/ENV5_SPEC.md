# ENV5 — Thành phố sống: thời tiết và âm thanh

Ngày 24/10/2026 · chủ dự án duyệt trước sản xuất · nhánh `env5`, nền `dot3`.

**Trạng thái: ĐỀ XUẤT, chưa cho phép sản xuất hoặc phát hành.** Bước này chỉ đọc mã, đọc tài liệu, GET danh sách giọng/số dư, viết đặc tả và dự toán. Không tạo nhạc/giọng/SFX, không clone, không nghe qua endpoint sinh âm thanh, không tiêu credit, không push. Bản gốc: `C:/Users/Admin/hp-world-work/env5/ENV5_SPEC.md`; bản commit giống hệt: `docs/ENV5_SPEC.md`.

## Cơ sở, mục tiêu và phạm vi

Why: làm Hải Phòng có nhịp sống theo trời, giờ, nghề và con người; nhạc game tự sáng tác, hầu hết không lời, không lấn tiếng phố.

| ID | Khả năng cần đạt | Dấu hiệu thành công |
|---|---|---|
| CAP-1 | Thời tiết theo mùa, chuyển mượt, dùng chung trong phòng chơi | Hai máy vào muộn/sau reconnect nhận cùng trạng thái và lịch sự kiện; không nhảy sáng/mưa |
| CAP-2 | Ba danh sách nhạc thích ứng | Đổi vùng/giờ/nhiệm vụ không chồng hai bài ngoài thời gian fade; NPC vẫn nghe rõ |
| CAP-3 | NPC có giọng theo tình huống | Câu đúng vai, đúng phụ đề; không nói liên tục khi bị bấm/cọ vào |
| CAP-4 | Cảnh âm theo vùng, trời, giờ | Mưa dưới mái khác ngoài phố; cảng/chợ/ga phân biệt được khi nghe |
| CAP-5 | Kiểm soát nguồn gốc, chi phí, hiệu năng | Mỗi tệp có hồ sơ quyền và chi phí; đạt các cổng F trước khi mở rộng |

Đã đọc `js/audio.js`, `js/skymodel.js`, `js/main.js`, `js/device.js`, thêm `js/daynight.js`, `tools/perf.mjs`, `tools/diag.mjs`, `tools/perfbudget.mjs`, phần perf/TIER trong `KNOWLEDGE.md`, `CLAUDE.md`; tài liệu nhà bán lại `../ai33_api.md`. Đối chiếu chỉ đọc `dot3q:content/dot3q/tutorial.json` và `npc4:docs/NPC4_SPEC.md`; đây là nhánh đang phát triển, phải khóa lại ID khi tích hợp, không coi mọi đề xuất N4 đã chạy trong env5.

Hiện trạng: WebAudio thủ tục đã có sóng, ù xe, máy xe, còi, chim, dế đêm, gió tốc độ, rít lốp, nhạc ngũ cung 16 nốt và SFX nhiệm vụ. `updateAudio(dt, env)` nhận biển/đêm/giao thông/còi/máy xe/cây xanh; `tryHorn` có còi cảng. Chỉ có master mute, chưa có mixer giọng hay nhạc tệp. `main.js` gọi ngày đêm và âm thanh mỗi khung; `daynight.js` quản lý vòm trời/mây, ánh sáng, FogExp2, PMREM; `skymodel.js` cung cấp mô hình khí quyển/công thức JS–GLSL, không phải hệ thời tiết. Ngày game hiện là **1.440 giây thật = 24 phút**, khởi đầu 09:00; xích vĩ đang cố định đầu tháng 10. Chưa có máy trạng thái thời tiết.

Ràng buộc: cảm ứng chỉ quyết UI; TIER 0–3 quyết hình và ngân sách. Không sinh âm thanh lúc người chơi tương tác; mọi giọng là tệp duyệt trước. Không sao chép bài, nghệ sĩ, giọng người thật, mẫu thương mại chưa có quyền. Ngoài phạm vi: triển khai code, trộn nhánh, thời tiết dự báo an toàn, ngập lụt vật lý, phá hủy do bão, lồng tiếng toàn bộ hội thoại/truyện, voice chat AI trực tiếp.

## A. Thời tiết Hải Phòng

### A1. Trạng thái, mùa và giờ

Đây là **xác suất thiết kế gameplay**, không phải thống kê khí tượng hay dự báo. Dùng mùa theo lịch Việt Nam (xuân 2–4, hè 5–8, thu 9–11, đông 12–1), múi giờ Asia/Ho_Chi_Minh. Chọn trạng thái chính từ bảng, áp trọng số giờ rồi chuẩn hóa về 100%; chỉ xét khi hết thời gian giữ, không tung xúc xắc mỗi khung.

| Trạng thái chính | Xuân % | Hè % | Thu % | Đông % | Giữ, phút thật |
|---|---:|---:|---:|---:|---|
| Nắng | 15 | 25 | 35 | 15 | 6–12 |
| Nhiều mây | 23 | 15 | 28 | 22 | 5–10 |
| Âm u | 18 | 8 | 14 | 25 | 5–10 |
| Mưa phùn / nồm xuân | 25 | 0 | 2 | 6 | 5–9 |
| Mưa rào hè | 5 | 25 | 10 | 2 | 3–6 |
| Dông + sét | 2 | 12 | 4 | 0 | 2–4 |
| Sương sớm sông/biển | 7 | 2 | 5 | 8 | 2–5 |
| Gió mùa đông bắc lạnh | 4 | 0 | 2 | 22 | 7–12 |
| Nóng oi | 1 | 13 | 0 | 0 | 4–8 |
| Tổng | 100 | 100 | 100 | 100 | |

Mưa phùn và nồm dùng chung preset nhưng là hai tham số độc lập: độ ẩm/ướt nền cao có thể xảy ra khi không có hạt mưa. Nóng oi = nắng mờ, ít gió, độ ẩm cao; không đổi cơ chế sức khỏe người chơi ở đợt đầu. Trạng thái ban đêm mang tên hiển thị “trời quang” thay “nắng”, giữ tham số mây/quang.

| Giờ game | Quang/nắng | Mây | Âm u | Phùn/nồm | Rào | Dông | Sương | Lạnh | Oi |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 00–05 | 0,6 | 1 | 1 | 1,2 | 0,7 | 0,6 | 1,5 | 1,2 | 0,4 |
| 05–09 | 1 | 1 | 1 | 1,2 | 0,7 | 0,5 | 3 | 1,2 | 0,5 |
| 09–15 | 1,4 | 1 | 1 | 0,8 | 1 | 1 | 0 | 0,8 | 1,8 |
| 15–19 | 1 | 1 | 1 | 0,8 | 1,6 | 1,8 | 0 | 1 | 1,2 |
| 19–24 | 0,7 | 1 | 1,1 | 1 | 1 | 0,8 | 0,4 | 1,2 | 0,5 |

Ví dụ hè 15–19: tổng trọng số 125,2; xác suất sau chuẩn hóa lần lượt 19,97 / 11,98 / 6,39 / 0 / 31,95 / 17,25 / 0 / 0 / 12,46%. Trạng thái đang giữ không bị cắt chỉ vì vượt mốc giờ; sương tan dần 30–60 giây sau 09:00. Sương mạnh hơn gần nước nhưng không làm phố nội thành thành sương biển toàn bản đồ.

**Bão là lớp sự kiện riêng**, không thêm vào bảng 100%: mùa 6–10, tối đa một lần/7 ngày game, xác suất đề xuất 1% tại kiểm tra đầu ngày đủ điều kiện, tắt trong onboarding và thí điểm. Báo trước tối thiểu 10 phút thật (biểu tượng, bản tin trong game, NPC); cao điểm 3–5 phút thật rồi giảm mưa/gió 2 phút. Không dùng cảnh báo game như thông báo thiên tai thật. Có cửa sổ hoạt động thay thế trong nhà, không khóa tiến độ hoặc gây mất đồ.

### A2. Chuyển trạng thái và nguồn thời gian

Luồng hợp lệ: quang ↔ mây ↔ âm u ↔ phùn/rào ↔ dông; quang/mây ↔ oi; âm u ↔ lạnh; mây/âm u ↔ sương. Nếu lần chọn yêu cầu nhảy xa, chèn pha mây/âm u 30–60 giây, nằm trong thời gian chuyển; không reset bộ đếm liên tục. Mây, nắng, fog, gió nội suy smoothstep 30–90 giây thật; hạt/âm mưa 5–15 giây; ướt tăng 45–90 giây, khô 3–6 phút sau mưa. Vũng theo mask mặt đất, không mọc trên mái/cầu khi đang ở dưới cầu. Khi tới giới hạn giữ phải chọn lại hoặc gia hạn tối đa một lần để tránh kẹt trạng thái.

Một đồng hồ game nguồn chung; thời gian chuyển, hồi chiêu và cache dùng đồng hồ monotonic/server time thật, không dùng giờ game bị tua. Mùa mặc định theo ngày lịch phòng chơi; máy chủ gửi ngày/mùa, không theo lịch máy client. Solo lưu seed/ngày/pha; QA được ép thời gian và thời tiết qua cổng QA dự kiến, không thành lệnh gian lận online. Nếu muốn mặt trời theo mùa thật, đợt mở rộng tính xích vĩ theo ngày ở nguồn duy nhất và giữ JS/GLSL nhất quán; không sửa hằng số tháng 10 chỉ ở một phía.

### A3. Hình theo TIER và ngân sách tăng thêm

Các số sau là **trần đề xuất cần đo sau triển khai**, không phải số đo hiện tại. Trần bao gồm ô/áo mưa và gió của phần env5; không cộng lại toàn bộ NPC4. Hạt dùng một batch GPU (Points/instanced quads), vị trí từ seed/time trong shader; không tạo object/cập nhật từng hạt bằng JS. Che mưa bằng mask mái/shelter lấy mẫu thưa, không raycast từng hạt.

| TIER | Hình cho mưa, ướt, sương, mây, chớp, gió | Hạt tối đa | Δcalls toàn khung / CPU p95 / GPU p95 |
|---|---|---:|---|
| 0 | Batch mưa thưa tùy chọn; nền sẫm/roughness; FogExp2; mây tĩnh màu; đổi sáng nhẹ; gió tối thiểu | 200 | +2 / 0,3 ms / 0,7 ms |
| 1 | Mưa GPU gần camera; vệt/vũng giả instanced, phản chiếu env; fog; mây hiện có; chớp không bóng; gió cây/cờ gần | 800 | +4 / 0,5 ms / 1,0 ms |
| 2 | Mưa + splash thưa gộp; mask ướt/IBL; sương nền và vài dải ven nước; mây phủ nội suy; gió shader | 2.400 | +8 / 0,7 ms / 1,5 ms |
| 3 | 5.000 hạt, splash gộp; vũng env rõ hơn; sương nhiều lớp giới hạn; mây/gió chi tiết | 5.000 | +12 / 1,0 ms / 2,0 ms |

Δcalls tính tất cả pass, kể cả bóng. Không planar reflection/SSR mặc định; nếu thử TIER3 về sau phải có hạn mức riêng, chưa nằm trong duyệt này. Không thêm đèn sét đổ bóng; sét là flash ánh sáng/quad giới hạn, tiếng sấm trễ theo khoảng cách/343 m/s (mô hình game). Tùy chọn giảm chớp thay bằng sáng dịu, không nhấp nháy chuỗi nhanh. Gió dùng chung vector cho hạt/cây/cờ/âm, không bật skeleton cho toàn bộ cây. Không nướng PMREM mỗi khung: giữ nhịp sẵn có, trải việc, tránh trùng peak upload/compile.

Thứ tự hạ chất lượng khi vượt trần: splash → dải fog → mật độ hạt → vũng; giữ tín hiệu trạng thái/đường ướt/phụ đề. Không hạ chất lượng chỉ vì `HAS_TOUCH`; thiết bị cảm ứng GPU mạnh được đầy đủ theo TIER.

Đo tương lai bằng `node tools/perf.mjs --port 8177 --quality full --json <file>` và bản `lite`, thêm `node tools/diag.mjs --port 8177 --quality full|lite` (chạy riêng từng giá trị). Ghim `__hp.pinQuality(true)`, cùng GPU, camera, giờ, DPR, số NPC, trình duyệt và phiên A/B khô–mưa–sương. Ghi `__hp.tier`, `__hp.gpu`, p50/p95 frame, CPU, toàn bộ calls/triangles, heap, PCM audio. `perf.mjs` chưa đo riêng GPU: dùng timer query không disjoint/DevTools GPU capture và ghi phương pháp. `perfbudget.mjs` có trần cũ 260 lite/900 full và ép SwiftShader: chỉ dùng cổng cấu trúc, không suy FPS/GPU thật từ đó, không tự nới trần để cho qua. Bổ sung probe QA thời tiết/âm thanh sau duyệt; diag hiện có chưa chứng minh shelter hoặc đồng bộ thời tiết.

### A4. Lối chơi, nghề và nhiệm vụ

NPC N4 nhận `weatherIntent`, không đổi occupation/quest ID. Người đi bộ gần camera mở ô hoặc mặc áo mưa; chọn shelter có sức chứa và lối đi hợp lệ, không xuyên nhà/đứng chắn cửa, không hủy lịch nghề. Trẻ em ưu tiên trú cùng nhóm, không được giao lời rao/công việc người lớn. Một NPC không mang cả ô lẫn tay lái; người đi xe dùng áo mưa. Chỉ cập nhật quyết định 1–2 Hz, giới hạn 8 quyết định shelter mỗi tick, có hysteresis để tránh ra/vào liên tục.

Mưa thường: tốc độ giao thông ×0,9; mưa nặng ×0,8, tăng khoảng cách dừng. Xe người chơi: độ bám ×0,9/0,8, gia tốc giảm 5/10%, không thêm ngã xe hoặc mất thưởng. Áp ở mô phỏng có thẩm quyền, mọi TIER cùng hệ số; quãng T7–T9 nhập môn dùng preset tập an toàn, không bất ngờ trơn hơn. Không thay đổi collider/làn xe.

Nghề Đợt 3: shipper +5% thưởng cơ bản khi nhận đơn trong mưa đủ ngưỡng, khóa snapshot lúc nhận, không farm đổi trời/reconnect; xe ôm/taxi nới hạn giờ 10–15%; quán cóc chuyển chỗ phục vụ có mái; hướng dẫn viên có tuyến trú; nhiếp ảnh thêm khung ảnh sau mưa; câu cá/nhạc đường phố tạm đổi hoạt động an toàn khi dông. Các mức là đề xuất balance, server tính thưởng đúng một lần. Chỉ dùng ID đang có sau chốt dot3q; N4 ghi SH/XO/TX/QC/HD/AN/CA/NH là nhãn nghề tham chiếu, không tự tạo nhiệm vụ mới trong code.

Daily: “Giao hàng giữ khô”, “Chụp bóng phố sau mưa”, “Chào bình minh ven sông”, “Trà nóng ngày gió lạnh”. Máy chủ chọn theo forecast trong ngày; mỗi daily phụ thuộc trời có lựa chọn thay thế cùng thưởng trong 5 phút thật nếu trời không tới hoặc người chơi không muốn chờ. Chụp ảnh xét vùng/giờ/seed/trạng thái máy chủ, không đọc pixel phản chiếu nên TIER0 vẫn hoàn thành được. Bão không bắt người chơi ra đường/chụp sét; mọi mục tiêu trong PLAY_RADIUS thực, không giao tới bờ biển ngoài vùng chơi.

### A5. Mạng và tùy chọn thời tiết thật

Máy chủ quyết `{schemaVersion, weatherRevision, seed, season, gameDay, serverNow, from, to, transitionStart, transitionEnd, holdUntil, cloud, precipitation, humidity, wetness, fog, windVector, temperatureBand, eventSchedule}`. Phát snapshot lúc vào/reconnect, khi đổi pha và heartbeat 30 giây; lịch sét có event ID/time/position chung, client tự vẽ/nghe theo khoảng cách. Seed **không đủ** nếu phiên bản thuật toán/đồng hồ khác: gửi cả tham số và version. Client bỏ revision cũ, nội suy bằng thời gian đồng bộ; không gửi từng hạt và không cho client tự quyết thưởng. Ngân sách payload thời tiết ≤1 KB/s/người; mục tiêu thực tế thấp hơn nhiều.

Mất mạng: client giữ snapshot, nội suy hết pha rồi hiển thị “chưa đồng bộ”; không tự đổi thời tiết có lợi/nhận thưởng online. Reconnect sửa mượt 5–15 giây trừ khi cần sửa trạng thái nhiệm vụ ngay. Solo dùng cùng thuật toán với seed cục bộ, không gọi API thời tiết ngầm.

**Mặc định: thời tiết mô phỏng theo mùa, server seed chung**, ổn định và kiểm thử được, không phụ thuộc mạng ngoài. Tùy chọn “gần với Hải Phòng hiện tại”: server đọc Open-Meteo tọa độ 20,8575/106,68182, current temperature/precipitation/weather_code/cloud_cover/wind/humidity, timezone Asia/Ho_Chi_Minh; cache 15 phút, timeout 5 giây, backoff, không gọi từ từng client, không thu vị trí người chơi. API keyless thích hợp thử phi thương mại; [điều khoản Free API](https://open-meteo.com/en/terms) không cho phép mặc nhiên dùng miễn phí cho game thương mại. Dữ liệu có nghĩa vụ ghi nguồn riêng; endpoint thương mại hoặc tự host cần ngân sách riêng, chưa đăng ký ở bước này.

Ưu: cảm giác cùng sống với thành phố; nhược: nguồn dự báo có sai số, thời tiết thực kéo dài/không hợp ngày game 24 phút, hạn mức/giấy phép/đứt mạng. Chế độ thật giữ cường độ thực, làm mượt, ngày đêm game giữ riêng và ghi rõ “tham khảo trời thực, giờ trong game”. Dữ liệu >60 phút tuổi chuyển mô phỏng qua 60 giây, thông báo nhỏ; không dùng weather_code để suy có bão chính thức hoặc phát cảnh báo thiên tai thật.

## B. Nhạc: ba danh sách tự sáng tác

### B1. Danh mục mở rộng

Toàn bộ tên dưới là tên làm việc tự đặt. 100% nhạc nền không lời ở đợt đầu; không lấy melody/sample từ bản ghi dân ca hay thương mại. Chất liệu Việt thể hiện bằng nhạc cụ/nhịp, không yêu cầu “giống nghệ sĩ/bài/game X”. Không đưa tiếng còi, lời rao nhận diện thật vào master nhạc.

| Danh sách | Bài dự kiến | Thời lượng mỗi bài | Chất liệu / ý đồ |
|---|---|---|---|
| Chill sáng 05–10 | Cửa ga buổi sớm; Nắng qua hàng cây; Bến thức giấc (3) | 150 giây | sáo trúc, guitar mộc, piano; 70–85 BPM |
| Chill chiều 10–18 | Bóng phượng; Dạo bên sông; Ngõ gió nhẹ (3) | 150 giây | đàn tranh, guitar, lo-fi vừa; 75–90 BPM |
| Chill tối 18–23 | Đèn ven hồ; Hiên trà; Phố lên đèn (3) | 150 giây | đàn bầu thưa, piano ấm; 65–80 BPM |
| Chill đêm 23–05 | Bến yên; Qua ô cửa; Mây ngủ trên sông (3) | 150 giây | ambient, piano tối giản, không trống mạnh |
| Nhiệm vụ tập trung | Tuyến giao sớm; Theo bản đồ; Nhịp tay nghề (3) | 120 giây | pulse nhẹ, đàn tranh/guitar; 90–105 BPM |
| Nhiệm vụ căng nhẹ | Kịp chuyến; Qua nút phố; Bước cuối tuyến (3) | 120 giây | percussion tự tạo, bass tiết chế; 105–120 BPM |
| Nhiệm vụ hoàn thành/lên cấp | Trao kiện; Khép việc; Dấu mới; Bậc nghề (4) | 8 giây | stinger giai điệu cùng thế giới; không giật to |
| Thời tiết mưa | Mưa ngoài hiên; Vệt nước bên đường (2) | 120 giây | piano/đàn tranh thưa, không trộn mưa vào bản nhạc |
| Thời tiết dông | Mây dồn; Khoảng lặng trước sấm (2) | 120 giây | drone/pulse thấp, không gây kinh dị |
| Thời tiết nắng | Gió trên sân; Nắng mặt sông (2) | 120 giây | sáo/guitar thoáng |
| Thời tiết sương | Bờ xa; Lối sông mờ (2) | 120 giây | ambient/đàn bầu rất nhẹ |
| Thời tiết gió lạnh | Chén trà ấm; Cổ áo mùa gió (2) | 120 giây | guitar/piano ấm, ít treble |

Tổng **12 chill + 10 nhiệm vụ (6 loop, 4 stinger) + 10 thời tiết = 32 tệp: 28 loop dài và 4 stinger**, tổng 3.752 giây = 62 phút 32 giây. Đây là catalog mục tiêu, không phải số tệp đã có.

Mỗi loop có WAV master 48 kHz/24-bit lưu ngoài gói game, BPM/key, loopStart/loopEnd theo mẫu; cắt rìa tại zero-crossing, nghe nối ≥10 vòng. Không coi fade đầu/cuối do AI tạo là seamless loop. Có thể crossfade 0,5–2 giây tại seam sau biên tập; phần intro/outro tách metadata. Stem là tùy chọn mở rộng (bed/melody/percussion cùng sample count/BPM/key); nhà bán lại chưa chứng minh API xuất stem, không tính stem như khả năng có sẵn.

### B2. Bộ điều phối, mức âm và tải

Thứ tự: cảnh truyện quan trọng → nhiệm vụ đang hoạt động → thời tiết nổi bật → chill giờ/vùng. Vùng cảng/ga/chợ chỉ điều chỉnh palette/bộ chọn, không thêm playlist thứ tư. Hai bộ chọn từ cùng catalog không phát đồng thời; chỉ hai deck trong crossfade equal-power 4–8 giây; ưu tiên điểm ô nhịp nếu có metadata, còn không dùng fade an toàn. Điều kiện đổi vùng giữ 15 giây/hysteresis 20 m; giữ bài ít nhất 60 giây, đổi trời phải ổn định 20 giây; nhiệm vụ khẩn có thể cắt sớm bằng fade 1–2 giây. Shuffle bag không lặp lại hai bài vừa nghe trong pool ≥3; pool 2 bài xen khoảng nghỉ 15–40 giây, tránh loop mãi. Stinger 8 giây tối đa một lần/3 giây, gộp sự kiện lên cấp/thưởng.

Music target **−18 LUFS-I**, voice **−16 LUFS-I** (câu rất ngắn kiểm thêm loudness ngắn hạn/cảm nhận), ambiance **−24 LUFS-I**; true peak từng tệp ≤−1 dBTP. Đây là chuẩn nội bộ phối game, không tuyên bố chuẩn broadcast. Gain staging/mix cuối limiter ceiling −1 dBTP; đo cả cảnh mưa+dông+xe+NPC, không chỉ normalize từng tệp. NPC foreground duck music 8 dB, attack 80–150 ms, release 600–1.000 ms, môi trường giảm 3 dB nếu cần; stinger chờ hết câu nhiệm vụ. Không cộng dồn duck thành im lặng khi nhiều bark; gain master mute độc lập.

Xuất `.ogg` chứa Opus, music stereo 48 kHz 96 kb/s tiêu chuẩn, 64 kb/s tiết kiệm; voice mono 24–32 kb/s, SFX/ambience stereo 64–96 kb/s. Kiểm decode/loop thực Chrome/Edge/Firefox/Safari mục tiêu; nếu cần AAC fallback cùng master, chỉ tải một codec, catalog không tăng số nội dung. Dùng streaming cho music dài (hai audio element/MediaElementAudioSource), giải mã AudioBuffer cho bark/SFX ngắn; không decode toàn catalog thành PCM. Tải trên gesture khi vào game, resume AudioContext đúng chính sách trình duyệt; tab ẩn pause/giảm tải, trở lại không phát dồn bark cũ.

| TIER | Bitrate nhạc | Tải đầu âm thanh ≤ | Cache đĩa LRU ≤ | PCM resident tăng thêm ≤ | Spatial voice đồng thời |
|---|---:|---:|---:|---:|---:|
| 0 | 64 kb/s | 1,5 MB | 15 MB | 8 MiB | 2 |
| 1 | 64 kb/s | 2 MB | 25 MB | 16 MiB | 3 |
| 2 | 96 kb/s | 3 MB | 60 MB | 32 MiB | 5 |
| 3 | 96 kb/s | 4 MB | 100 MB | 48 MiB | 8 |

Tất cả tier có đủ nội dung theo tải dần; TIER không bắt người chơi dùng mạng nhiều: có cài đặt tiết kiệm dữ liệu/không prefetch, được ghi đè bitrate độc lập. 3.752 giây music ≈45,0 MB ở 96 kb/s hoặc 30,0 MB ở 64 kb/s, chưa overhead. LRU chỉ lưu gói được chọn, không tải cả thư viện lúc boot. PCM float32 voice 24 kHz mono là 96 KB/s; 30 giây =2,88 MB; một loop stereo 48 kHz dài 150 giây nếu decode hết sẽ ~57,6 MB, vì vậy phải stream. Fallback thủ tục nếu offline/tải lỗi; khi nhạc tệp chạy, giảm/tắt giai điệu 16 nốt để không đánh đôi.

Cài đặt riêng: tổng, nhạc khám phá/thời tiết, nhạc nhiệm vụ/stinger, giọng NPC, tiếng môi trường, xe/SFX/UI; lưu cục bộ; mute giọng vẫn có phụ đề, mute nhạc không tắt tiếng phố. Chế độ hỗ trợ nghe tăng voice/giảm nền, giảm tiếng sấm và chớp; phụ đề âm thanh quan trọng `[Tiếng sấm ở xa]` có thể bật.

## C. Giọng NPC

### C1. Catalog câu và phép đếm

Một “ý câu” có hai cách nói/take duyệt trước. Nhân theo giọng phù hợp vai, **không nhân mọi câu cho cả 16 giọng**. Tiếng Việt trước, phụ đề VI/EN lấy nội dung i18n; chưa có dự toán TTS tiếng Anh toàn bộ. Không đọc thẻ cảm xúc trong phụ đề.

| Nhóm | Ý câu | Biến thể/ý | Giọng áp dụng | Số clip | Giây TB |
|---|---:|---:|---:|---:|---:|
| Va chạm / suýt va / chắn đường / còi (4×4) | 16 | 2 | 16 | 512 | 2 |
| Chào theo giờ, bắt chuyện, quen/lạ, tạm biệt, bấm mãi | 18 | 2 | 16 | 576 | 2,5 |
| Rao/mời khách theo nghề (8 nghề ×4) | 32 | 2 | 2/ý | 128 | 3 |
| Mưa/tối/sự kiện/chạy/nhảy/chụp ảnh | 20 | 2 | 16 | 640 | 2,5 |
| Giao việc/nhận hàng/trả lương/lên cấp (8 nghề ×4) | 32 | 2 | 2/ý | 128 | 4 |
| Nhập môn T0–T13: mở bước + xác nhận | 28 | 2 | 2 dẫn chuyện | 112 | 4 |
| Truyện: mở/kết 12 cảnh dự kiến | 24 | 2 | 2/ý | 96 | 5 |
| Đám đông nền không thông tin nhiệm vụ | 12 | 2 | 4 | 96 | 2 |
| Tổng | 282 | | | **2.288** | **6.080 giây** |

Tổng thoại cuối ≈101 phút 20 giây, ~24,3 MB ở 32 kb/s mono (18,2 MB ở 24 kb/s), cộng overhead/metadata 10–15%. 12 cảnh truyện là **suất dự phòng**, chưa xác nhận số cảnh thực; 8 nghề lấy nhóm N4/Đợt 3, phải ánh xạ content trước sản xuất. Nhân vật nhỏ tuổi không dùng câu lái xe/rao nghề: 512/576/640 là **trần casting**; thay slot sai tuổi bằng câu đi bộ phù hợp, không thu câu người lớn rồi đổi cao độ.

T0 rời ga; T1 chọn dáng; T2 đi/chạy; T3 ngắm bảng ga; T4 bản đồ tới Cô Mận; T5 nói chuyện/ngồi nghỉ; T6 vẫy tay; T7 xe đạp qua mốc; T8 bài lái vui/số tám/an toàn; T9 dừng xe máy; T10 đơn shipper đầu; T11 bát phở; T12 trà đá/câu mẫu an toàn/Chị Yến; T13 nhận hộ chiếu. Giữ text/target thật của `dot3q`, không viết lại flow. Mỗi bước có mở và xác nhận, skip không phát xác nhận giả; chỉ hai giọng hướng dẫn, không đọc mọi nút/đoạn văn. Truyện chỉ hai đầu cảnh; phần giữa có chữ.

Ví dụ an toàn 12+: “Đi chậm một chút nhé!”, “Cho mình qua với nhé.”, “Xin chào, hôm nay bạn muốn đi đâu?”, “Mình nhận được hàng rồi, cảm ơn bạn.”, “Mưa rồi, vào hiên nghỉ một lát nhé.” Người lớn dùng “mình/bạn”, “mời bạn”, “cảm ơn nhé”; trẻ dùng “em” và câu lược chủ ngữ như “Chào nhé!”; tránh đoán “anh/chị/cô/chú/em” đối với người chơi, không đọc tên tài khoản tự do, không chửi/miệt thị/đe dọa khi va chạm hoặc spam.

ElevenLabs v3 dùng thẻ theo [hướng dẫn chính chủ](https://elevenlabs.io/docs/overview/capabilities/text-to-speech/best-practices): `[happy] Chào bạn, trời hôm nay đẹp quá!`, `[sighs] Mưa lại tới rồi, vào hiên nghỉ nhé.`, `[whispers] Phố ngủ rồi, đi nhẹ thôi nhé.` Thẻ là chỉ dẫn có thể không được tuân thủ; phải nghe duyệt. Không dùng chung thẻ v3 cho Vbee/Minimax/Fish/Kokoro/Edge, không giả định API `/v3` của nhà bán lại đồng nghĩa model Eleven v3. Tài liệu ai33 chưa nêu tham số chọn model cho TTS: cần xác nhận routing/model trước khi dùng biểu cảm; giữ bản text thuần làm fallback.

### C2. Dàn 16 vai và voice_id ứng viên thật

Đọc miễn phí ngày 24/10/2026: `GET /v3/voices?provider=vbee&locale=northern&page_size=100` trả 20 giọng; Minimax Vietnamese 18; ElevenLabs Vietnamese trang 1 có tổng 6.865 (đọc 20). Tên Việt Vbee được trình bày lại dấu theo ID vì response hiển thị lỗi encoding ở PowerShell. ID dưới giữ nguyên từ API. **Chưa tạo/nghe thử và chưa được duyệt quyền**; nhãn vai mong muốn không phải chứng nhận tuổi/chất giọng/đồng ý của chủ giọng.

| Vai | Ứng viên `voice_id` | Metadata API / khoảng trống |
|---|---|---|
| V01 trẻ em nam | `vbee_hn_male_vietbach_child_22k-vc` | male, child, northern; Việt Bách |
| V02 trẻ em nữ | `vbee_hn_female_nganha_child_22k-vc` | female, child, northern; Ngân Hà |
| V03 thiếu niên nam | `vbee_hn_male_minhquan_yt-stable` | young, northern; Minh Quân; **chưa xác minh teen** |
| V04 thiếu niên nữ | `vbee_hn_female_hachi_book_22k-vc` | young, northern; Hà Chi; **chưa xác minh teen** |
| V05 thanh niên nam | `elevenlabs_O23Cqi4uAGNdt3mzZNEx` | Tran Tes, young, northern |
| V06 thanh niên nữ | `elevenlabs_nEhDMwIfsaozFyu41OZe` | Thanh, young, northern |
| V07 trung niên nam | `elevenlabs_6i3bMNTnURXcwmEoL4gG` | Dang/Friendly, middle_aged, northern |
| V08 trung niên nữ | `elevenlabs_Q7XJO40lrbzqrkrnlA7V` | An, middle_aged, northern |
| V09 cao tuổi nam | `vbee_hn_male_phuthang_stor80dt_48k-fhg` | old, northern; Anh Khôi |
| V10 cao tuổi nữ | `minimax_362703657091274` | Audiobook Woman, Middle-aged; **chưa có elder nữ xác minh**, cần casting thay |
| V11 nam hướng dẫn | `minimax_362703657091264` | Professional Guide, Middle-aged; locale vi, chưa rõ Bắc |
| V12 nữ hướng dẫn | `minimax_362703657091272` | Dependable Woman, Middle-aged; locale vi, chưa rõ Bắc |
| V13 nam nghề/bán hàng | `vbee_hn_male_thanhlong_talk_24k-stl` | adult, northern; Thanh Long nâng cao |
| V14 nữ nghề/bán hàng | `vbee_hn_female_ngochuyen_full_24k-stl` | adult, northern; Ngọc Huyền nâng cao |
| V15 du khách nam | `elevenlabs_pHMSzlSRiVLr5kB4DGOR` | Vinh, middle_aged, southern |
| V16 du khách nữ | `elevenlabs_EMReIZ5lTnliUU7kH10X` | Phuong Loan, middle_aged, southern |

Mục tiêu 10 vai tuổi×nam/nữ +6 vai bổ sung, giọng Bắc chiếm chính; ba slot V03/V04/V10 cần duyệt casting, không coi đã đủ độ tuổi chỉ từ ID. Không chỉnh pitch để mạo nhận người thật/trẻ em. Có thể thuê diễn viên trưởng thành thể hiện vai hư cấu trẻ; phải có hợp đồng và xem xét sự phù hợp. Giọng trẻ em tổng hợp trong thư viện vẫn phải xác minh quyền/sự đồng ý nguồn giọng; không clone trẻ thật.

### C3. Phát giọng và chống lặp

Metadata clip: stable lineId, NPC archetype/occupation, locale, subtitleKey, voiceId/model, emotion, event, priority, cooldown, duration, loudness, lipEnvelope, provenanceId. Không truyền text ra API khi chơi. Cùng NPC giữ voice profile; không random đổi giọng giữa câu. Ràng buộc nghề/tuổi từ N4; server chỉ gửi event/lineId đã allowlist khi cần đồng bộ, không URL tùy ý. Hội thoại riêng chỉ người tương tác nghe; bark công cộng trong bán kính nghe, không relay nhiều lần từ nhiều client.

Ưu tiên: nhiệm vụ/truyện/onboarding > bắt chuyện > phản ứng va chạm > rao hàng > nền. Một foreground voice tại người chơi, một câu/NPC; bark nền cũ bị bỏ nếu chờ >2 giây, không phát dồn. Clip nhiệm vụ hết hạn phát vẫn hiện chữ; không cắt xác nhận giao việc giữa câu trừ cảnh bắt buộc. Panner 3D inverse-distance, ref 2 m, max 18–25 m, rao hàng tối đa 30 m với gain nhỏ; nền đám đông là bed stereo theo vùng, không hàng chục panner. Cản tường low-pass/gain bằng kiểm tra thưa 2 Hz cho tối đa nguồn đang nghe, không raycast mỗi NPC mỗi khung.

Hồi chiêu cùng NPC: va chạm 12 giây, suýt va 15, còi/chắn 20; chào 45; môi trường 60; rao 45–90 có jitter; cùng clip 120 giây. Sau 3 lần bấm trong 5 giây chỉ nói một câu “Mình nghe rồi nhé”, sau đó im 30 giây; không phát thưởng/đổi quest lặp. Cooldown nhóm quanh người chơi 3 giây, bark tự phát toàn cảnh ≤4/phút (ngoài nói chuyện chủ động). Shuffle bag, không lặp ngay biến thể trước. Rời vùng/teleport hủy queue; tab ẩn không tích queue.

Phụ đề bật mặc định cho foreground, hiện tên vai hư cấu và tùy chọn hướng/khoảng cách; phụ đề nền có công tắc riêng. Lip sync đơn giản: RMS envelope tiền tính cửa sổ 20–40 ms, làm mượt để mở hàm 0..1, không tuyên bố khớp âm vị. Chỉ animate NPC đang nói và trong khoảng 15 m, kết câu về đóng miệng; nếu rig không có hàm dùng chuyển động miệng đơn giản sau khi N4 chốt rig; TIER0 được tắt nhép môi mà không mất phụ đề.

## D. Tiếng môi trường

| Lớp | Giữ thủ tục sẵn có | Tệp bổ sung mục tiêu | Điều khiển |
|---|---|---|---|
| Mưa | noise lọc, biến gain dưới mái | 4 loop: phùn/mưa phố/mái hiên/mưa nặng | precipitation, shelter, mặt đất; fade 5–15 giây |
| Sấm | thud/noise làm placeholder nội bộ | 4 one-shot 4–8 giây | event sét server, khoảng cách, cooldown 20 giây |
| Gió | noise tốc độ xe hiện có | 2 loop gió ven nước/lạnh | gió trời tách khỏi gió xe, tránh nhân đôi |
| Sông/biển/cảng | sóng + `tryHorn` hiện có | 2 loop nước/bến; 2 còi tàu ngắn | vị trí nước/cảng trong bản đồ, lịch 60–180 giây |
| Chim/côn trùng | birdCall/dế đêm | 2 one-shot chim bản địa nếu cần | sáng/cây xanh; giảm khi dông/đêm |
| Chợ | ù phố thủ tục | 2 bed sáng/chiều không lời rõ | vùng chợ + giờ mở, tắt ban đêm |
| Phố | hum/buzz/honk/engine/squeal | 2 loop phố xa/ngõ yên | traffic, giờ, vùng; xe gần vẫn thủ tục |
| Ga | chưa có bed riêng | 2 loop ga xa/sảnh ga | giờ, vị trí; không loa thông báo/bản nhạc thật |

Tổng **22 tệp**, giả định 14 loop×30 giây +8 one-shot×5 giây =460 giây, ≈3,68 MB ở 64 kb/s hoặc 5,52 MB ở 96 kb/s; thời lượng bảng phân bổ khi sản xuất có thể xê dịch trong tổng. Bed đám đông không câu rõ thuộc D; 96 bark đám đông có câu ở C, không tính hai lần. Dùng hai bed vùng tối đa khi crossfade; tối đa 4/6/8/10 nguồn tệp đồng thời theo TIER (gồm voice, không gồm node procedural cố định); ưu tiên voice, hạn chế nguồn panner theo B.

Thí điểm lấy 6 tệp: mưa ngoài phố 30s, mưa mái hiên 30s, gió 30s, bến nước 30s, chợ 30s, sấm xa 6s =156 giây. Chưa cần tệp chim/còi tàu/ga vì thủ tục hoặc placeholder đủ duyệt logic; ga là phạm vi mở rộng. Loop sạch, không tiếng nhạc quán/tiếng nói cá nhân nhận diện được. Nếu thu tại chỗ phải xin phép vùng tư/nhân vật nghe rõ, không lấy âm từ video có bản quyền.

## E. Nguồn và bản quyền

Các kết luận sau là điều kiện chọn nguồn dự án, có nguồn chính chủ kiểm ngày 24/10/2026; cần lưu bản điều khoản tại **ngày tạo/mua**, không dựa vào nhãn “royalty-free” hay việc API gọi được. Quyền thương mại theo hợp đồng khác với bảo đảm tác phẩm có bản quyền/độc quyền ở mọi nơi.

| Nguồn | Khả năng / điểm phải kiểm | Kết luận dùng |
|---|---|---|
| ai33.pro bán lại | Nhiều model/giọng, có sẵn credit; tài liệu chủ dự án chưa có hợp đồng cấp lại quyền, tài khoản upstream, ngoại lệ voice library, quyền phân phối tệp trong game | Chỉ ứng viên và dự toán; chưa chấp thuận đưa đầu ra vào game |
| Suno qua ai33 | Giá ví dụ 3.600/task, thường hai clip; không chứng minh task nằm trong gói trả phí hợp lệ của chủ sở hữu được cấp quyền | Không suy quyền từ số credit; yêu cầu giấy xác nhận chuỗi quyền và điều kiện game/stream |
| Suno chính chủ trả phí | [Trang quyền thương mại](https://help.suno.com/en/articles/9601665) nêu quyền đi kèm gói trả phí; phải kiểm điều khoản tại thời điểm tạo, tránh mẫu/lyrics bên thứ ba | Có thể xem xét khi tài khoản/hóa đơn thuộc dự án và phạm vi game rõ |
| ElevenLabs chính chủ | [Billing](https://elevenlabs.io/docs/overview/administration/billing) phân biệt quyền thương mại gói paid và free phi thương mại có ghi nguồn; quyền voice library và hạn chế model vẫn phải kiểm | Ưu tiên TTS/SFX trả phí trực tiếp, chọn giọng có chứng cứ quyền |
| Vbee / MiniMax / Fish chính chủ | Tiếng Việt và giá có thể phù hợp; chưa có báo giá/hợp đồng cụ thể cho dự án | Xin điều khoản phân phối game, quyền giọng, lưu trữ vĩnh viễn, sửa/cắt; không tự coi mọi model/giọng đều thương mại |
| Edge Read Aloud / giọng Edge qua ai33 | Không có bằng chứng giấy phép tạo và phân phối thương mại; tài liệu Read Aloud không phải Azure Speech | **Loại khỏi sản xuất** tới khi có cấp quyền Microsoft rõ; miễn phí truy cập không tạo quyền |
| Kokoro / thư viện cộng đồng | [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M/tree/main) có Apache-2.0 ở model; không tự chứng minh quyền từng voice pack, ngôn ngữ Việt hoặc dịch vụ bán lại | Kiểm model/weights/voice/source riêng; chưa chọn làm giọng Việt mặc định |
| CC0 / thư viện royalty-free | [Freesound FAQ](https://freesound.org/help/faq/) có nhiều loại license, không phải tất cả CC0; uploader có thể đăng sai quyền | Ưu tiên CC0 rõ người tạo/nguồn, lưu trang từng tệp; CC BY cần attribution; loại NC/nguồn mơ hồ |
| Nhạc/SFX thủ tục tự viết | Chủ động melody/code/sample; không dùng sample không rõ quyền | Mặc định nền an toàn để dựng và duyệt thí điểm, giữ khả năng fallback |
| Thuê nhạc sĩ/diễn viên | Hợp đồng phải bao gồm tác phẩm, bản ghi, biểu diễn, sửa/loop/stem, nền tảng, lãnh thổ, thời hạn, game/marketing/stream | Ưu tiên nhạc định danh khi có ngân sách; yêu cầu cam kết sample và chứng từ chuyển/cấp quyền |

**Mặc định đề xuất:** logic thời tiết + âm thủ tục để phát triển; SFX chọn CC0 có nguồn hoặc tự thu; nhạc chủ đề thuê sáng tác, nhạc bổ trợ cân nhắc dịch vụ chính chủ có quyền rõ; NPC TTS chính chủ trả phí với giọng được phép dùng cho game. Ai33 chỉ dùng để sản xuất nếu chủ dự án nhận được xác nhận bằng văn bản đủ chuỗi quyền, bao gồm nhà cung cấp upstream và voice cụ thể. Không chuyển credit đã có thành mặc định “phải dùng hết”.

Chủ dự án cần xác minh: reseller có quyền cấp cho dự án dùng thương mại và phân phối bản ghi nhúng trong web game (tệp có thể tải được), trailer/livestream; nội dung sau hủy gói; chỉnh sửa/loop/stem; tranh chấp/thu hồi giọng và phương án thay; danh tính/đồng ý của người có giọng. Không nhân bản giọng người thật khi chưa có đồng ý bằng văn bản cho mục đích, thời hạn, phạm vi, lưu trữ và thu hồi; không bắt chước người nổi tiếng. Danh sách API không thay thế văn bản đồng ý/quyền hợp lệ.

Sổ nguồn gốc bắt buộc từng tệp, đề xuất `content/audio/provenance.jsonl` khi triển khai: assetId, provider/reseller/upstream, modelVersion, voice_id (nếu có), prompt/text/tags nguyên văn, tác giả/diễn viên, ngày UTC, jobId, số credit/USD thực, giấy phép + URL + bản chụp/ngày/hợp đồng, invoice reference, consent reference, source/master SHA256, render/edit history, codec/bitrate/LUFS/peak, người duyệt/ngày, phạm vi quyền/ghi công, trạng thái `quarantine|approved|rejected|revoked`. Không ghi key vào prompt/log/repo, hợp đồng/consent nhạy cảm để kho riêng, chỉ lưu mã tham chiếu. Pipeline chỉ đóng gói asset `approved`; thu hồi có kill-switch và tệp thay. Không tạo sổ “đã duyệt” giả khi chưa sản xuất.

## F. Dự toán, đợt làm và duyệt

### F1. Cơ sở giá và cách quy đổi

GET `/v1/credits` ngày 24/10/2026: **978.400 credit**, đúng mức chủ dự án nêu. Tất cả GET trong bước này là danh sách giọng/số dư được phép; không gọi task/create/poll/preview. **Chi phí tạo âm thanh bước đặc tả: 0 credit, 0 USD.** Công sức làm đặc tả không quy thành phí API.

Tài liệu ai33: nhạc chỉ có **ví dụ** 3.600 credit/task (không là báo giá cam kết); SFX đặt thời lượng 50 credit/giây, tối thiểu 50; SFX automatic 200/task nhưng không cam kết thời lượng/loop. Không có giá TTS theo model/ký tự và không có tỷ giá mua credit→USD. Vì vậy dùng `p = credit/1.000 ký tự` và `R = credit/USD` theo hóa đơn mua thật; mọi cột USD chính xác là credit/R, không coi credit ai33 bằng credit ElevenLabs/Suno chính chủ.

Để có mức dự phòng review, **giả định stress budget p=1.000**, trung bình 45 ký tự/clip ngắn và 90 cho onboarding/truyện; phải đếm text/tags đúng quy tắc tính tiền của provider trước khi sản xuất. Đây không phải đơn giá công bố. Minh họa riêng **R=10.000 credit/USD**, chưa xác minh; không dùng số USD này làm báo giá nạp tiền.

### F2. Thí điểm để nghe/xem

**8 bài/tệp nhạc**: 4 chill theo bốn khung giờ ×150s; 1 nhiệm vụ tập trung ×120s; 1 hoàn thành ×8s; 1 mưa ×120s; 1 sương ×120s =968s. Nắng dùng chill sáng để nghe logic; dông/lên cấp/gió lạnh thuộc mở rộng. Không cộng “hai clip/task” thành hai bài đạt ngay: dự toán bảo thủ 8 task để giữ 8 tệp, rồi biên tập loop/stinger.

**150 clip giọng tổng cho 6 giọng**, không phải 150×6: 59 ý thường ×2 biến thể +28 câu nhập môn +4 câu cảnh =150 clip. Phân phối V05/V06/V07/V08 mỗi giọng 20 clip, V13 30, V14 40 =150; chia nội dung 32 giao thông, 30 chào/bắt chuyện, 20 nghề/rao, 20 môi trường, 16 nghề/giao việc, 28 nhập môn (T0–T13 mỗi bước mở+xác nhận), 4 mở/kết cảnh mẫu. Bảng tổng hợp nhóm và phân phối vai phải khớp ở script trước sản xuất; tổng ≤150. 59 ý thường có hai cách nói; 28 câu nhập môn và 4 câu cảnh là câu riêng, một take duyệt mỗi câu. Mục tiêu ~450 giây thoại, ~6.750 ký tự; hai nhóm dẫn chuyện dùng hai giọng trong sáu vai, không thêm giọng mới. Chỉ chọn sáu ứng viên này nếu quyền đã xác minh, nếu không thay bằng giọng chính chủ hợp lệ mà vẫn giữ số slot.

**6 tiếng nền** như D (156s), **3 preset trời nắng/quang + mưa + sương**, ngày đêm hiện có, một khu phố có hiên và một điểm ven nước trong vùng chơi. Mock server hai client, QA ép chuyển/seek/reconnect. Chỉ bắt đầu sản xuất sau duyệt nguồn/quyền và trần chi; bước hiện tại không thực hiện các hạng mục đó.

| Mục | Phép tính credit ai33 tham khảo | Credit thí điểm | USD thật / minh họa R=10.000 |
|---|---|---:|---|
| Music | 8 task ×3.600, không dựa clip đôi | 28.800 | 28.800/R / $2,88 |
| Voice | 6,75×p; tại p giả định 1.000 | 6.750 | 6.750/R / $0,675 |
| SFX có thời lượng | 156s ×50 | 7.800 | 7.800/R / $0,78 |
| Thời tiết mô phỏng | không gọi tạo/forecast trả phí | 0 | $0 API; công triển khai riêng |
| Tổng cơ sở tại giả định | 36.600 +6,75p | **43.350** | 43.350/R / **$4,335** |
| Dự phòng 30%, làm tròn lên | sửa take/lỗi loop/chọn lại | **56.355 trần** | 56.355/R / **$5,6355** |

Trần tham chiếu ~5,76% số dư; còn 922.045 credit nếu chi hết trần và không có khoản khác. Nếu dùng automatic SFX 6×200=1.200, tổng cơ sở là 36.750 và trần 47.775, **không tương đương** đảm bảo 156s: chỉ xem là phương án tiết kiệm khi output đủ dùng. Không chọn automatic để giả có 5 loop 30s với cùng giá.

Thí điểm tải đầy đủ nhạc ~11,62 MB ở 96 kb/s (7,74 MB ở 64), giọng ~1,8 MB ở 32, nền ~1,25 MB ở 64; tổng ~14,7 MB trước overhead, khoảng 17 MB sau dự phòng 15%. Tải đầu vẫn theo B, không tải trọn thí điểm để mở game.

### F3. Mở rộng và USD ngoài reseller

| Mục mở rộng toàn catalog (đã gồm thí điểm) | Credit tham khảo | USD công thức / minh họa R=10.000 |
|---|---:|---|
| 32 tệp nhạc, 32 task bảo thủ | 115.200 | 115.200/R / $11,52 |
| 2.288 clip voice, 112.320 ký tự giả định | 112,32p =112.320 tại p=1.000 | 112.320/R / $11,232 |
| 22 SFX, 460s | 23.000 | 23.000/R / $2,30 |
| Weather theo mùa/server | 0 credit | $0 tạo âm thanh; server/network/dev tính riêng |
| Tổng cơ sở | 138.200 +112,32p =250.520 | 250.520/R / $25,052 |
| Tổng +30% | **325.676** | 325.676/R / **$32,5676** |

112.320 ký tự =2.080 clip thường×45 +208 clip onboarding/truyện×90; dự phòng bao cả take bị loại, không thêm 30% lần nữa ở từng dòng. Full trần ~33,29% số dư; thí điểm là tập con, không cộng chồng 56.355 vào 325.676 nếu đã tận dụng lại. Chưa có đơn giá TTS thực thì chưa có báo giá tổng chắc chắn; nếu p=3.000, thí điểm cơ sở 56.850, trần 73.905; full cơ sở 475.160, trần 617.708. Dừng trước tạo nếu giá thực vượt trần duyệt hoặc quyền chưa đủ, không tự tăng hạn mức vì còn số dư.

Full tải âm thanh ~45,02 MB music +24,32 MB thoại +3,68 MB nền =73,02 MB; dự phòng 15% ~84 MB, không gồm WAV master/codec dự phòng được chọn thay thế. Dữ liệu voice EN, thêm nghề/cảnh, stem, bản sửa ngoài dự phòng, thu âm và CDN chưa tính trong credit.

Vì mặc định quyền ưu tiên chính chủ/thuê người, cần **phong bì USD độc lập** để chủ dự án cân nhắc, không gọi là báo giá nhà cung cấp:

| Nguồn an toàn hơn | Thí điểm: khoản dự trù USD | Full: khoản dự trù USD | Cần xác minh trước mua |
|---|---:|---:|---|
| Music thuê sáng tác/biên tập | $400–1.200 | $1.500–4.000 | báo giá, số phút nhạc độc lập, stem, số vòng sửa, quyền game/stream |
| TTS chính chủ + diễn đạt/biên tập | $20–100 | $100–400 | model, ký tự, voice rights, thuế; công casting tính riêng |
| SFX CC0/tự thu/biên tập | $0–100 | $0–300 | nguồn từng tệp, thiết bị/địa điểm, quyền ghi âm |
| Tổng phong bì âm thanh | **$420–1.400** | **$1.600–4.700** | chưa gồm thuế, lao động lập trình/QA, CDN |

Đây là ngân sách đề xuất để xin báo giá, không trộn vào credit ai33 hoặc cộng cả hai phương án thành chi bắt buộc. Nhạc thủ tục/CC0 có thể đưa phí mua về $0 nhưng vẫn cần công sáng tác/biên tập và duyệt quyền. Không có căn cứ báo giá tiền công theo ngày của nhóm: ước lượng khối lượng dưới dùng để xếp lịch, chủ dự án áp đơn giá nội bộ `D USD/ngày công`.

### F4. Đợt, nghiệm thu và rủi ro

| Đợt sau khi duyệt | Nội dung và đầu ra | Ngày công dự trù |
|---|---|---:|
| 0 | Chốt nguồn/quyền, casting, đếm ký tự, báo giá thật, danh sách tệp, trần; chưa tạo nếu quyền chưa rõ | 1–2 |
| 1A | Mô phỏng nắng/mưa/sương, clock server, shelter mẫu, QA trạng thái/diag/perf, âm thủ tục | 4–6 |
| 1B | Sản xuất 8 music/150 voice/6 nền trong trần đã duyệt; loop/loudness/provenance/mixer | 3–5 |
| 1C | Chủ dự án nghe/xem build nội bộ + bảng chi thực + perf A/B; chọn sửa/dừng/mở rộng | 1–2 |
| 2 | Thêm mùa/dông/gió, 16 vai/32 music/22 nền, nghề/daily và N4; kiểm quyền/perf lại | 10–18 |

Thí điểm 9–15 ngày công; full thêm 10–18, tổng 19–33, chưa tính thời gian chờ hợp đồng/nhạc sĩ. Công tiền =ngày×D; chia vai và làm song song chỉ sau xếp nhóm, không cam kết lịch giao. Bão và thời tiết thật là đợt tùy chọn riêng 3–5 ngày, không làm ngầm trong thí điểm.

Tiêu chí duyệt nghe/xem:

1. Chủ dự án nghe session 30 phút đi phố + nhiệm vụ + mưa; không lặp cùng bark trong 120 giây, không quá 4 bark tự phát/phút, không spam/cắt câu nhiệm vụ. Mọi clip mẫu phát âm đúng Hải Phòng, Tam Bạc, Lạch Tray; 100% clip đưa game có người duyệt, không tiếng nhạc/lời lạ, không clipping. Kiểm 10 vòng loop không click; phụ đề khớp ý, bắt đầu lệch ≤150 ms và kết ≤300 ms so với clip.
2. TIER0/1 vẫn thấy đủ trạng thái và hoàn thành cùng daily; laptop cảm ứng GPU mạnh không tự xuống lite. Cùng phiên A/B đạt trần A3, frame p95 không xấu hơn >10% so khô cùng tier và không thêm khựng >50 ms do tải/giải mã audio. Nếu nền đã không đạt mục tiêu 60 FPS TIER2/3 hoặc 30 FPS TIER1 thì ghi cả baseline; không tuyên bố đạt chỉ vì Δ nhỏ. TIER0 mục tiêu giữ chơi được với fallback, không hứa 30 FPS phần mềm. Heap/PCM và tải đầu đạt B; không rò nguồn sau 100 lần chuyển trời/vùng/hội thoại.
3. Chuyển sáng–mưa–sương–đêm, vào dưới mái/ra phố, đóng/mở tab, mất context, mạng chậm/offline, không gesture và mute đều không lỗi JS/404/tiếng nổ gain; hủy queue đúng. Diag giữ nguyên bất biến xe/làn/collider/quest, shelter mới không nhốt NPC.
4. Hai client clock khác nhau/late join/reconnect có cùng revision, wetness/gameplay và lịch sét; lệch thời điểm bắt đầu chuyển ≤250 ms sau đồng bộ ở RTT≤150 ms, còn render nội suy độc lập. Không nhân thưởng shipper khi reconnect/đổi trời; mọi weather daily có lối thay thế.
5. 100% tệp đóng gói có provenance và quyền approved, không giọng clone chưa đồng ý; không tải master/kho hợp đồng/key vào client. Báo cáo chi thật có task/model/ký tự/take loại, không vượt trần; tất cả file game kiểm hash theo manifest. Chỉ sau chủ dự án duyệt build thí điểm mới mở rộng; chưa cho phép push/phát hành.

Rủi ro chính và xử lý: reseller không chứng minh quyền → chuyển chính chủ/CC0/thủ tục; TTS không rõ model/đơn giá → chốt route và p trước khi tạo; ID giọng đổi/thu hồi → lưu bản approved và thay vai hợp lệ; AI nhạc không loop hoặc nghe giống bài có sẵn → loại, biên tập/sáng tác lại, không “sửa đủ khác”; nền mưa lấn thoại → duck/limiter và nghe thiết bị loa nhỏ/tai nghe; shader/PCM vượt trần → giảm lớp và streaming; N4/dot3q đổi ID/rig → adapter theo version, không sửa content độc lập; thời tiết thực/nguồn API lỗi → cache/fallback mô phỏng.

### F5. Sáu quyết định cần chủ dự án duyệt

1. **Nguồn/quyền:** mặc định thủ tục + CC0 rõ nguồn, TTS chính chủ, nhạc thuê/tạo chính chủ; ai33 chỉ sau có xác nhận chuỗi quyền. Chọn hướng nào?
2. **Trần thí điểm:** mặc định duyệt phạm vi 8 nhạc/150 clip tổng/6 nền, chưa duyệt chi tự động; nếu chọn ai33 lấy trần 56.355 credit có điều kiện p≤1.000 và giá nhạc đúng giả định, báo giá lại khi sai. Nếu chọn hướng chính chủ/thuê, xin báo giá trong phong bì $420–1.400. Chốt mức nào?
3. **Trời và thời gian:** mặc định mùa theo lịch, ngày game 24 phút, weather mô phỏng seed server; thời tiết thật và bão để sau. Có đổi mặc định không?
4. **Giọng và ngôn ngữ:** mặc định VI + phụ đề VI/EN, 6 vai người lớn ở thí điểm; 16 vai ở full, teen/cao tuổi nữ cần casting lại và xác minh quyền. Có yêu cầu giọng/diễn viên cụ thể đã có giấy phép không?
5. **Gameplay mưa:** mặc định thưởng shipper +5%, xe giảm bám nhẹ, thời hạn nới 10–15%, không ngã/mất đồ; onboarding miễn ảnh hưởng và daily có thay thế. Duyệt mức này không?
6. **Nhạc và trải nghiệm:** mặc định không lời toàn bộ, sắc thái Việt nhẹ, nhạc nhỏ hơn phố, tự duck khi nói, có tắt chớp/tiết kiệm dữ liệu. Chọn điểm muốn ưu tiên đổi khi nghe thí điểm?

## Rà soát bản đặc tả

Coherence: CAP-1..5 có mục tiêu và bằng chứng; mọi trần là đề xuất chưa đo; giá TTS/tỷ giá và quyền chưa được tự coi đã xác minh. Preservation: A–F phủ yêu cầu chủ dự án; khoảng trống casting/giá/quyền/điểm móc đang phát triển ghi rõ; không triển khai hoặc gọi tạo âm thanh. Bố cục và đường dẫn theo yêu cầu trực tiếp của chủ dự án; không tạo cây SPEC/memlog bổ sung của skill. Phần nguồn dùng link chính chủ, không sao chép điều khoản dài; kiểm lại ở ngày sản xuất.
