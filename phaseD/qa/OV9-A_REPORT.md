# OV9-A — PC online

Cập nhật 2026-10-27T17:52:07.845Z. Nhánh ov9a; HEAD ca27d6777369630787392d4603e1f054967116d1; mã sản phẩm Pages 0be182b924491c204666a856b660e880074dd727; image sha256:2428e2a961eedf205cec2d710828dbb7b4f05152398fcf6865b80eaad6880e48. **Kết luận chỉ xét ba mục phần A theo luật chốt lượt9**. A2/B/C có báo cáo riêng; toàn bộ cổng tự động do phần C chịu trách nhiệm.

## Môi trường

- Đã đọc báo cáo phần A mới nhất, C2/FIX/G2, QA, release, TOUR và quyết định demo; [nguồn/hash](ov9a/read-inputs.json). DEMO_DECISIONS ở phaseD/DEMO_DECISIONS.md, không có phaseD/memory. Các yêu cầu thời lượng cũ dưới27phút đã bị thay bằng giới hạn **≤33phút, không tối thiểu**.
- npm ci gốc đã chạy: EUSAGE vì repo không có package.json/lock gốc; [log](ov9a-npm-root.log). npm ci server/ và tools/qa/ thành công trước test, audit0; không bỏ test vì dependency.
- Hai site buildPages từ cùng SHA, không sửa dist, không deploy: phocang mặc định online wss://play.phocang.app; haiphong3d solo. [build](ov9a/build/build-ov9a.json); kiểm per-site2/2. URL không có query server; QA chỉ chuyển transport mặc định sang loopback để không chạm hạ tầng thật.
- Compose production image, PG17 disposable, role hp_game/schema game, migrations209, CAPACITY100/hàng chờ, read-only/drop capabilities/restart unless-stopped; chỉ loopback13720–13722. 329/329tệp image khớp source cuối, Pages không lệch sản phẩm: [provenance](ov9a/product-equivalence.json).
- JWKS/anonymous/Google/Turnstile thử; account1 mới hoàn toàn, không seed onboarding/tiền/quest/vị trí cho TOUR. Realtime chỉ mount chỉ đọc, không gọi media production. Các account2/3 có fixture cohort tách khỏi người đi TOUR.
- Chrome thật 1366×768, gpulock + .sh; TIER1, GPU "ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU (0x000028A0) Direct3D11 vs_5_0 ps_5_0, D3D11)". Bàn phím/chuột và nút giao diện thật; không teleport, sửa đồng hồ/quest/reward, tắt tính năng hay ghép mảnh. fast=true là Shift/chọn tiếp tục nhanh bằng điều khiển thường; thời gian thực vẫn bị kiểm≤33phút.

## Ba mục phần A

|Mục|Kết quả|Bằng chứng|
|---|---|---|
|1. single continuous real-control TOUR, exact 18 scenes / 7 stamps / postcard / <=33 minutes|ĐẠT|[certificate](ov9a/certification.json), [JSON TOUR](ov9a/pc-final/real-online-pc.json), [browser](ov9a/pc-final/browser.json)|
|2. mid-tour restart/reload retains progress, selected notebook and exact stamp set|ĐẠT|[certificate](ov9a/certification.json), [JSON TOUR](ov9a/pc-final/real-online-pc.json), [browser](ov9a/pc-final/browser.json)|
|3. fresh online account completes chapter 1 and opens its first Experience card|ĐẠT|[certificate](ov9a/certification.json), [JSON TOUR](ov9a/pc-final/real-online-pc.json), [browser](ov9a/pc-final/browser.json)|

Chuyến cuối: hoàn tất, 18.871phút (1132.242giây), 18cảnh, 26hoạt động intro/fact/stamp/postcard; [bưu thiếp tải thật](ov9a/pc-final/postcard.png), [giao diện](ov9a/pc-final/real-postcard.png). Tuyến Nhà hát → bánh đa → Quán Hoa → Lê Chân → Tam Bạc → Chợ Sắt → cảng → Nhà hát. [PG trước restart cuối](ov9a/pc-final/progress-before-final-restart.json), [PG sau](ov9a/pc-final/progress-db.json) đọc độc lập exact18claimed/exact7tem và so nguyên trạng qua restart.

|Cảnh trong hành trình liên tục|Kết quả|Ảnh giao diện|
|---|---|---|
|story.1.1 — Chỗ hẹn đầu tiên|ĐẠT|[ảnh](ov9a/pc-final/tour-story.1.1.png)|
|story.1.2 — Quán bánh đa cô Nụ|ĐẠT|[ảnh](ov9a/pc-final/tour-story.1.2.png)|
|story.1.3 — Linh gửi ghim|ĐẠT|[ảnh](ov9a/pc-final/tour-story.1.3.png)|
|story.2.1 — Dãy mái ngói|ĐẠT|[ảnh](ov9a/pc-final/tour-story.2.1.png)|
|story.2.2 — Tấm ảnh Quán Hoa|ĐẠT|[ảnh](ov9a/pc-final/tour-story.2.2.png)|
|story.2.3 — Tìm tượng Lê Chân|ĐẠT|[ảnh](ov9a/pc-final/tour-story.2.3.png)|
|story.3.1 — Quảng trường Lê Chân|ĐẠT|[ảnh](ov9a/pc-final/tour-story.3.1.png)|
|story.3.2 — Đứng lùi ra một chút|ĐẠT|[ảnh](ov9a/pc-final/tour-story.3.2.png)|
|story.3.3 — Hỏi đường ra hồ|ĐẠT|[ảnh](ov9a/pc-final/tour-story.3.3.png)|
|story.4.1 — Ngồi sau xe chú Lâm|ĐẠT|[ảnh](ov9a/pc-final/tour-story.4.1.png)|
|story.4.2 — Hồ là hồ, sông là sông|ĐẠT|[ảnh](ov9a/pc-final/tour-story.4.2.png)|
|story.4.3 — Tự đi thử xem|ĐẠT|[ảnh](ov9a/pc-final/tour-story.4.3.png)|
|story.5.1 — Xe đẩy cạnh cô Thoa|ĐẠT|[ảnh](ov9a/pc-final/tour-story.5.1.png)|
|story.5.2 — Bát hàng đầu tiên|ĐẠT|[ảnh](ov9a/pc-final/tour-story.5.2.png)|
|story.5.3 — Gọi chú Lâm|ĐẠT|[ảnh](ov9a/pc-final/tour-story.5.3.png)|
|story.6.1 — Ngoài cổng cảng|ĐẠT|[ảnh](ov9a/pc-final/tour-story.6.1.png)|
|story.6.2 — Hàng cẩu bên sông|ĐẠT|[ảnh](ov9a/pc-final/tour-story.6.2.png)|
|story.6.3 — Một vòng phố Cảng|ĐẠT|[ảnh](ov9a/pc-final/tour-story.6.3.png)|

Tải lại giữa chuyến ở story.3.1: [sổ tay](ov9a/pc-final/mid-tour-restart.png), [tem](ov9a/pc-final/mid-tour-stamps-reloaded.png); so toàn bộ bước/status/version và đúng ID tem trước/sau, cả tem hiển thị. Tải lại sau hoàn tất: [story.6.3](ov9a/pc-final/post-tour-reload.png), [sổ7tem](ov9a/pc-final/seven-stamps-reloaded.png). Browser đồng thời ghi drop/reconnect và reload online.

Người mới: cùng account mới của chuyến, hoàn tất story.1.1/1.2/1.3, mở Linh nhắn → Xem chỗ Trải nghiệm → thẻ đầu tiên qua UI thật, rồi đi bộ bằng phím thật tới quán cà phê, tham gia có ACK200 và cafe-opera được đánh dấu đã thử. [thẻ](ov9a/pc-final/newcomer-first-experience.png), [hoạt động thật](ov9a/pc-final/newcomer-first-activity.png). Chi tiết thẻ: ✳ Cờ tướng vườn hoa · 52 m; không dùng fixture thay chương1/đi đường/tham gia.

## Kiểm liên quan và thay đổi

- Hồi quy tuyến/duration/runner/resume/acceptance/site21/21; guard verdict2/2; observer PG thực disposable1/1. Không skip; [targeted](ov9a/targeted-regression.log), [verdict](ov9a/acceptance-regression.log), [observer](ov9a/progress-regression.log). Phần C chạy full gates; A không lặp lại bộ ngoài phạm vi.
- HTTP/launcher2/2 và bộ liên quan17/17 sau bổ sung tham gia hoạt động thật: [HTTP](ov9a/http-regression.log), [journey](ov9a/journey-regression.log). Static host thuộc cùng tiến trình điều phối, ghi mọi request đến cuối lượt: [lifetime](ov9a/pc-final/http-result.json).
- Nhận FX-NOTE/FX-ROUTE và giữ bản tích hợp tonghop/OV8-B/A2. Phát hiện thêm lỗi sản phẩm: requestedId của FX-NOTE giữ yêu cầu cảnh cũ khi nút Next chỉ đổi selectedId. [Test đỏ trước sửa](ov9a/next-scene-before-fix.log) tái hiện story.1.1 thay vì story.1.2; commit0be182b9 cập nhật yêu cầu theo nút Next. Ba regression notebook và bộ liên quan **20/20 xanh**: [log](ov9a/final-regression.log). Không ghi tiến độ từ UI selection.
- QA: cổng riêng; đọc notebook/stamps/tin nhắn trước/sau; người mới không reload trước TOUR, đi bộ thật tới hoạt động có ACK; chứng nhận đủ ba mục trên một chuyến; lấy GPU trước Compose và lưu exit diagnostic. Không sửa dist/không hạ chuẩn hay tắt tính năng.
- Lượt attempt1-driver-terminated bị kết thúc trước browser, không tạo JSON/ảnh gameplay; mã thoát4294967295, chưa có bằng chứng chỉ rõ nguồn kết thúc. Compose đã tự dọn. Lượt này giữ riêng, không dùng để tính đạt. Launcher mới giữ GPU trước Compose và heartbeat qua CLI.
- attempt2-observer-facade: lỗi QA đọc quest3 qua facade không có API; sửa sang API điện thoại hiện có. attempt3-http-lost: host Python mất listener giữa chuyến, asset ERR_CONNECTION_REFUSED rồi photo download timeout; thay bằng host Node thuộc tiến trình điều phối và bắt đồng thời click/download. Các lượt lỗi giữ riêng, không ghép vào chứng nhận.
- attempt4-windows-launch-path: chờ GPU rồi launcher Windows không quote được đường dẫn Node có khoảng trắng; sửa sang node qua PATH, chưa tạo Compose/gameplay. attempt5-await-final-fixes: chủ động dừng driver/Chrome đúng cây tiến trình sở hữu để nhận mã FX và dựng lại; Compose đã tự dọn. Các bản dựng trước FX và trước sửa Next giữ riêng.
- attempt6-disk-full: đã đi đủ18cảnh/7tem và tải bưu thiếp trong1219.875giây, nhưng ENOSPC khi ghi ảnh sổ tem sau reload. Không dùng lượt này để chứng nhận. Giữ nguyên bằng chứng lỗi; nén NTFS bản dựng thử thuộc OV9-A, giữ nguyên byte; launcher kiểm tối thiểu512MiB trống trước Compose và ghi dung lượng vào http-result. Kiểm HTTP sau thay đổi1/1, không skip; chạy lại toàn hành trình từ tài khoản mới với hơn4GB trống.

## Đối chiếu16quyết định

Bảng dưới dẫn trách nhiệm theo phân công cuối; không tự nhận đã nghiệm thu lại phạm vi A2/B/C.

|#|Quyết định|Trạng thái/đối chiếu|
|---|---|---|
|1|16+,khai năm sinh|Cổng tuổi/Auth thuộc C; Auth thật kiểm lúc mở|
|2|Link mở, tự account,queue,bot,noindex,toggle|URL trần online + queue100/101 localĐẠT trong Compose; thật kiểm lúc mở|
|3|PC+điện thoại|PC theo certificate phần A; touch thuộc A2; điện thoại vật lý kiểm lúc mở|
|4|Hai tuần24/7|Vận hành sau mở theo quyết định chủ dự án|
|5|Máy nhà/restart/backup/alert/status|Restart local có bằng chứng; phần thật kiểm lúc mở|
|6|Bốn cách tiêu tiền game|Phần A2; không đổi kinh tế|
|7|Nhịp Vừa|Phần C/economy; không thay mô phỏng bằng cohort thật|
|8|Odds/pity≤50/free/ngày/trùng→tiền|Phần A2/C|
|9|Giữ tiến độ|PG exact18cảnh/7tem+restart theo certificate; migrate/backup thật kiểm lúc mở|
|10|Mở hết ngày đầu|TOUR PC theo certificate;63quest A2;nhóm/Hội B;không tắt nội dung|
|11|Mic gần/gọi/tuổi/ẩnIP/Cloudflare|Realtime bật/mount readonly;media thật kiểm lúc mở;local C/B|
|12|Góp ý ảnh/vịtrí+Zalo/Discord/survey|Phần C;Storage/link thật kiểm lúc mở|
|13|Analytics consent/revoke/retention|Phần C;collector/purge thật kiểm lúc mở|
|14|Tự kiểm duyệt/admin10phút/ngày|Phần C;admin thật/lịch trực kiểm lúc mở|
|15|VI/EN,giọng Việt/phụđề Anh|Phần C;quyền audio ai33 đã duyệt,V13/V14phụđề theo chỉ đạo|
|16|Mọi gate+owner chơi thử|Full gates C;owner1–2h và14ngày vận hành sau mở,không chặn phần A|

## Kiểm5phút lúc mở

1. 0:00–1:00: URL trần HTTPS đúng SHA/online,WSS/TLS/tunnel/health/readiness/status/noindex;admin/metrics public404,Origin lạ bị chặn.
2. 1:00–2:00: anonymous+Turnstile thật,nhóm tuổi,Google giữ cùngUUID/nhânvật/receipt;đóng/mở đăng ký vẫn cho người cũ vào.
3. 2:00–3:00: hai mạng/thiết bị thoại gần+gọi hai chiều,PTT/mute/block/reconnect;16–17opt-in/18+default,SFU+TURN TLS443,RTP tăng,không lộIP.
4. 3:00–4:00:Storage private upload/read/delete;feedbackảnh→admin,URLcộngđồng/survey,VAPID sau consent,analytics consent/revoke/purge,PWA máy thật.
5. 4:00–5:00:backup mãhóa ngoài máy/hash/restore,watchdog/alert/status,CCU/queue/pool/CPU/RAM/5xx/429;ghiT0 và lịch14ngày. Hạ tầng thật hỏng thì lùi theo điều phối;không đưa vào NO-GO cục bộ phần A.

## Dọn và phần còn lại

Lỗi cục bộ còn lại trong phạm vi A: không có theo lượt cuối.

Compose cleaned=true; Chrome đóng trong finally và GPU trả trong launcher; HTTP đóng trong finally của điều phối. [cleanup](ov9a/cleanup.json), [gallery](ov9a/index.html), [hash bằng chứng](ov9a/EVIDENCE_INDEX.json). Không push/deploy/chạm hạ tầng ngoài/in khóa. Các mục thật và chủ dự án chơi thử được bàn giao như trên.

STATUS: GO-ONLINE
