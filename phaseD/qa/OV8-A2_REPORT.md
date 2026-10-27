# OV8-A2 — chứng nhận cục bộ điện thoại và nội dung

Cập nhật 2026-10-27T12:58:48.283Z. Nhánh `ov8a2`, worktree `C:/Users/Admin/hp-world-work/phaseD/ov8a2`. Phạm vi lượt 8 A2: TOUR cảm ứng 390×844 đủ 7 điểm; thiên phú; bốn cách tiêu tiền/vòng quay; nhiệm vụ phụ/ngày/tuần; app điện thoại; Trải nghiệm và toàn bộ cổng tự động. Phần PC/Hội/nhóm và phát hành có báo cáo phân công riêng; kết luận A2 không thay thế các phần đó. Không push/deploy, không ghi production, không tạo tác tử con, không tắt tính năng để lấy PASS.

## Đầu vào, bản dựng và môi trường

- Không tìm thấy OV7-A2_REPORT.md hay OV*-A2_REPORT.md tiền nhiệm tại vùng phaseD; dùng OV7-A_REPORT.md gần nhất cùng OV2, DEMO16, GATE/G2, FIX/C2, QA, kế hoạch mở và TOUR_SCRIPT. [Danh sách và SHA256](ov8a2/read-inputs.json). Theo chỉ đạo mới, thời lượng chỉ có trần 33 phút; quyền thương mại âm thanh đã được chủ duyệt, V13/V14 tạm phụ đề; media internet kiểm lúc mở.
- Đã chạy `npm ci` ở gốc: EUSAGE vì repo không có package.json/package-lock.json gốc; không tạo manifest giả. `npm ci --prefix server` và `npm ci --prefix tools/qa` thành công trước lượt kiểm sạch, audit0. [server](ov8a2/npm-server.log), [tools/qa](ov8a2/npm-tools-qa.log), [gốc](ov8a2/npm-root.log).
- BuildPages hai site từ a7c0b4f1b28a6f438ec9346d470e7b32f7cf0829, không sửa dist: phocang DEFAULT_SERVER=wss://play.phocang.app, NET_DEFAULT_ON=true; haiphong3d solo. Kiểm máy chủ lạ theo bộ site/network hiện có. [Build](ov8a2/build/build-ov8a2.json), [phocang assets](ov8a2/scan-phocang.json), [solo assets](ov8a2/scan-haiphong3d.json).
- Production image `hp-ov8a2:local`, ID sha256:ebe537bfc4c62dd64cc0bd9ae68b8f03e9029e76ecebb75ec1ec197c5ed78eed, 329 tệp đối chiếu nguồn, mismatch 0. [Đối chiếu](ov8a2/product-equivalence.json). HEAD QA khi lập báo cáo: f4d86dbcefafacbe1952623c59c407a162668091; công cụ đối chiếu từ SHA Pages tới HEAD để phát hiện mọi delta sản phẩm.
- PostgreSQL17 dùng tạm, role game hạn quyền/schema game, production-image Compose CAPACITY100/hàng chờ, read-only filesystem/drop caps/restart unless-stopped; chỉ loopback trong13260–13279. Không tunnel. Realtime secret chỉ mount read-only, không in/chép khóa; fixture chặn yêu cầu provider thật.
- Auth/JWKS, nối Google giả lập và Turnstile test có nhãn. Kiểm tính năng dùng fixture vốn/onboarding/unlock/vị trí hợp lệ để cô lập authority; không gán kết quả/receipt/phần thưởng. TOUR dùng CDP touch qua joystick/throttle thật, không teleport/chỉnh đồng hồ/tiến độ hoặc tắt traffic; fast chỉ chạy/đọc nhanh hợp lệ. Emulation không chứng nhận điện thoại vật lý hay FPS.

## Bảng hành trình A2

| Mục | Kết quả | JSON và ảnh |
|---|---|---|
| URL online không cần ?server=, hàng chờ100/101, nối lại/tải lại/restart | CHƯA ĐẠT | [Compose](ov8a2/phone/compose-result.json), [bốn client](ov8a2/phone/browser.json); kiểm queue riêng trong compose-interim.json |
| TOUR cảm ứng:18cảnh,7điểm,tới story.6.3,≤33phút | CHƯA ĐẠT | [TOUR](ov8a2/phone/real-online-phone.json): NaN phút; 11/18 claimed; 5/7 tem; input=touch |
| Máy quay, sổ tem, Bạn có biết?, bưu thiếp và tiến độ giữ sau restart cuối | CHƯA ĐẠT | [PG độc lập](ov8a2/phone/progress-db.json), [PG sau restart](ov8a2/phone/progress-after-restart.json), [bưu thiếp](ov8a2/phone/postcard.png), [ảnh bưu thiếp](ov8a2/phone/real-postcard.png) |
| Thiên phú chọn/học/đổi áp ngay | ĐẠT | [talents.json](ov8a2/talents/talents.json); 4 client; [học cảm ứng](ov8a2/talents/talent-learn-3.png), [đổi cảm ứng](ov8a2/talents/talent-respec-3.png) |
| Bốn cách tiêu tiền và vòng quay bằng touch | ĐẠT | [wallet](ov8a2/places/world-wallet.json): 9 giao dịch; [tủ đồ](ov8a2/places/world-wallet-wardrobe.png), [gara](ov8a2/places/world-wallet-garage.png), [vòng quay](ov8a2/places/world-wallet-wheel.png) |
| 19phụ+30ngày+8tuần+6mùa,thưởng/nhánh lựa chọn và restart | CHƯA ĐẠT | [optional-ui](ov8a2/content/optional-ui.json): 58/63; 4client VI/EN,2PC/2touch; ảnh từngquest cùng thư mục |
| App điện thoại và PWA | ĐẠT | [phone-apps](ov8a2/places/phone-apps.json): 20/20/20/20 app/client; ảnh app-3-*.png; manifest standalone, SW/cache/ngắt mạng |
| Ít nhất4loại Trải nghiệm, nội thất chung | ĐẠT | [browser](ov8a2/places/browser.json): mall, shop, chess, checkin, fish; [nội thất điện thoại](ov8a2/places/interior-four-3.png) |

7điểm: Nhà hát lớn → quán bánh đa trong nhà → Quán Hoa → tượng Nữ tướng Lê Chân → hồ/phố Tam Bạc → Chợ Sắt → ngoài cảng, rồi về Nhà hát. Mốc từngcảnh dưới đây là lúc mở cảnh; trạng thái claimed được đối chiếu độc lập từ PG, không suy từ ảnh.

| Cảnh | Trạng thái bền | Ảnh/mốc thực |
|---|---|---|
| story.1.1 | ĐẠT | [ảnh](ov8a2/phone/tour-story.1.1.png), mốc 0.0 giây |
| story.1.2 | ĐẠT | [ảnh](ov8a2/phone/tour-story.1.2.png), mốc 62.7 giây |
| story.1.3 | ĐẠT | [ảnh](ov8a2/phone/tour-story.1.3.png), mốc 98.3 giây |
| story.2.1 | ĐẠT | [ảnh](ov8a2/phone/tour-story.2.1.png), mốc 108.7 giây |
| story.2.2 | ĐẠT | [ảnh](ov8a2/phone/tour-story.2.2.png), mốc 142.6 giây |
| story.2.3 | ĐẠT | [ảnh](ov8a2/phone/tour-story.2.3.png), mốc 153.0 giây |
| story.3.1 | ĐẠT | [ảnh](ov8a2/phone/tour-story.3.1.png), mốc 161.8 giây |
| story.3.2 | ĐẠT | [ảnh](ov8a2/phone/tour-story.3.2.png), mốc 255.0 giây |
| story.3.3 | ĐẠT | [ảnh](ov8a2/phone/tour-story.3.3.png), mốc 262.2 giây |
| story.4.1 | ĐẠT | [ảnh](ov8a2/phone/tour-story.4.1.png), mốc 271.2 giây |
| story.4.2 | ĐẠT | [ảnh](ov8a2/phone/tour-story.4.2.png), mốc 354.4 giây |
| story.4.3 | CHƯA ĐẠT | [ảnh](ov8a2/phone/tour-story.4.3.png), mốc 371.8 giây |

## Cổng tự động

| Bộ | Kết quả | Bằng chứng |
|---|---|---|
| server | ĐẠT | [log](ov8a2/gates/server.log): 881/884; fail 0; skip 3 |
| pages-wave7 | ĐẠT | [log](ov8a2/gates/pages-wave7.log): 87/88; fail 0; skip 1 |
| client | ĐẠT | [log](ov8a2/gates/client.log): 360/360; fail 0; skip 0 |
| client-dom | ĐẠT | [log](ov8a2/gates/client-dom.log): 9/9; fail 0; skip 0 |
| client-raw | ĐẠT | [log](ov8a2/gates/client-raw.log): 2/2; fail 0; skip 0 |
| net | KHÔNG ĐẠT | [log](ov8a2/gates/net.log): 468/470; fail 1; skip 1 |
| talent | ĐẠT | [log](ov8a2/gates/talent.log): 143/143; fail 0; skip 0 |
| shared-grid-quant | ĐẠT | [log](ov8a2/gates/shared-grid-quant.log): 44/44; fail 0; skip 0 |
| i18n | ĐẠT | [log](ov8a2/gates/i18n.log): exit 0 |
| content | ĐẠT | [log](ov8a2/gates/content.log): exit 0 |
| assets | ĐẠT | [log](ov8a2/gates/assets.log): exit 0 |
| water | ĐẠT | [log](ov8a2/gates/water.log): exit 0 |
| economy | ĐẠT | [log](ov8a2/gates/economy.log): exit 0 |
| pg | ĐẠT | [log](ov8a2/gates/pg.log): 65/65; fail 0; skip 0 |

Các conditional skip cần hạ tầng thật không biến thành đạt giả: PostgreSQL17/D14 có lượt riêng; Auth/Turnstile thật thuộc checklist. Không hạ ngưỡng roadprobe/nametags; mọi lần nhiễu được giữ lại và phép đo được chạy lại riêng sau khi đóng workload A2 trước kết luận. Kết quả tổng hợp: [certification.json](ov8a2/certification.json).

## Đúng16 quyết định demo

|#|Quyết định|Trạng thái|Đối chiếu|
|---|---|---|---|
|1|16+, khai năm sinh/chặn dưới16|CHƯA ĐẠT cục bộ; kiểm lúc mở|Policy/Auth local; Auth thật kiểm lúc mở|
|2|Link mở, account tự tạo, queue/chống bot/noindex/toggle đăng ký|ĐẠT cục bộ; kiểm lúc mở|Build theo site và queue100/101; Turnstile/toggle public kiểm lúc mở|
|3|PC và điện thoại|CHƯA ĐẠT phần A2|2PC/2touch390×844; TOUR PC thuộcA; thiết bị vật lý lúc mở|
|4|Hai tuần24/7|KIỂM LÚC MỞ/theo dõi|Lịch vận hành T0→T0+14ngày|
|5|Máy nhà, restart, backup ngoài máy, alert/status|CHƯA ĐẠT restart; kiểm lúc mở|Restart local; offsite/alert/status thật kiểm lúc mở|
|6|Đủ4cách tiêu, chỉ tiền game|ĐẠT|Wallet touch/PG receipt; vốn fixture có nhãn|
|7|Kinh tế nhịp Vừa|ĐẠT mô phỏng|economy_sim và authority; không nhận mô phỏng là cohort nhiều ngày thật|
|8|Odds công khai, pity≤50, free/ngày, trùng→tiền|ĐẠT UI; cổng economy|UI vòng quay và economy/receipt/reset VN; RNG thật của lượt UI|
|9|Giữ tiến độ sang bản chính|CHƯA ĐẠT cục bộ; kiểm lúc mở|PG/migrations/restart; backup/di trú thật kiểm lúc mở|
|10|Mở hết ngày đầu, nội dung đủ|CHƯA ĐẠT A2; phần khác kiểm riêng|TOUR,63quest,thiên phú,Trải nghiệm; Hội/nhóm theo báo cáoB|
|11|Mic gần/gọi,16–17opt-in,18+default,ẩnIP,Cloudflare|CHƯA ĐẠT policy; kiểm lúc mở|Voice gateway; mount read-only; SFU/TURN TLS443/hai mạng thật lúc mở|
|12|Góp ý ảnh/vị trí/lỗi,Zalo/Discord,survey|CHƯA ĐẠT cổng local; kiểm lúc mở|URL/private storage/admin thật kiểm lúc mở|
|13|Analytics đồng ý/revoke, không giữ chat/voice thường xuyên|CHƯA ĐẠT cổng local; kiểm lúc mở|Contract/security; collector/purge thật kiểm lúc mở|
|14|Lọc/tạm khóa/admin10phút/ngày|CHƯA ĐẠT cổng local; kiểm lúc mở|Server safety/admin/security; owner trực/diễn tập lúc mở|
|15|VI/EN,NPC Việt/phụ đề Anh|ĐẠT app; cổng i18n/audio|Apps/content hai ngôn ngữ;422audio/build; quyền đã duyệt,V13/V14tạm phụ đề|
|16|Mọi cổng và owner chơi1–2h|CHƯA ĐẠT cổng A2; kiểm lúc mở|A/B/C phải chốt đủ; owner playtest/kiểm5phút lúc mở|

Tên bản dựng: Phố Cảng. Bảng trên phân biệt bằng chứng A2, cổng tự động và phần kiểm lúc mở; không suy chứng nhận A2 thành đã mở production.

## Sửa, lần chạy không đạt và lỗi còn lại

- `45375536`: cô lập cổng/project, điều khiển UI touch và ghi PG/restart độc lập, thêm verdict tổng hợp. Regression navigation/duration/acceptance18/18; E2E thật mới là điều kiện chốt.
- Lượt cài đầu thành công; lần chạy lại npm để lưu log khi DLL đang dùng bịEPERM. Đã dừng riêng tiến trình A2, cài sạch và chạy lại từ đầu. Log lỗi giữ trong npm-*-locked-attempt.log và gates-install-interrupted/; không dùng các kết quả đó để chứng nhận.
- Lượt TOUR chờ GPU trước khi mở browser được thay bằng launcher giữ gpulock trước khi dựng Compose, để thời gian xếp hàng không dùng timeout của hành trình. Compose đầu đã down/volumes sạch; bằng chứng queue100/101 lưu ở phone-before-gpu/. Một lệnh dọn gộp bị automatic approval review từ chối (blocked by policy); chỉ dừng riêng waiter và down Compose bằng lệnh hẹp, không thử xóa lại thư mục TEMP đó. Thư mục fixture TEMP đầu giữ nguyên, không phải bí mật production.
- Các sửa phát sinh tiếp theo được ghi trong git log nhánhov8a2 và bằng chứng lần chạy; không sửa dist, không nới guard máy chủ.
- CÒN LẠI: phone full TOUR, queue101, reconnect, restart and durable stamps: TOUR browser exit 4294967295 during story.4.3 after 12/18 scenes; no complete postcard/7 stamps
- CÒN LẠI: 63 live optional quests and restart: real UI reached side 19/19, weekly 8/8, season 6/6 and daily 25/30; side.bridge_lights timed out waiting for quest3 intent; no restart comparison
- CÒN LẠI: all automated gates: server 881/881 pass; pages/client/talent/etc exit 0; net exit 1 solely roadprobe 2.090us > 2us while machine busy

## Danh sách kiểm5phút lúc mở

1. **0:00–1:00:** URLtrần HTTPS đúngSHA,vào online;WSS/TLS/tunnel/health/readiness/status;noindex/canonical;admin/metrics public404,Originlạ bịchặn.
2. **1:00–2:00:** Anonymous+Turnstile thật;dưới16bịchặn,16–17/18+đúngpolicy;nốiGoogle giữaccount/receipt;đóng/mở đăngký khôngđuổi người cũ.
3. **2:00–3:00:** Hai thiếtbị/hai mạng:mic gần+gọi2chiều,PTT/mute/block/reconnect;SFU+TURN TLS443,RTP tăng,ẩnIP. Khôngin khóa.
4. **3:00–4:00:** Private storage upload/read/delete;feedbackảnh/vịtrí→admin;Zalo/Discord/survey;VAPID khi consent;analytics consent/revoke/purge;càiPWA trênđiệnthoại thật.
5. **4:00–5:00:** Backupngoàimáy mãhóa,timestamp/hash và restore rehearsal;watchdog/alert/status;CCU100/queue/pool/CPU/RAM/5xx/429;ghiT0/T0+14ngày. Chốt đủA/B/C và owner playtest1–2h theo quyếtđịnhdemo.

## Dọn tài nguyên

[cleanup-final.json](ov8a2/cleanup-final.json) kiểm listener13260–13279,container thuộcproject A2 và tiếntrìnhChrome/server doA2 tạo. Giữ tácvụ của lượt khác. [Gallery](ov8a2/index.html), [SHA256](ov8a2/EVIDENCE_INDEX.json). Ảnh/JSON gốc tại C:/Users/Admin/hp-world-work/phaseD/qa/ov8a2/.

STATUS: NO-GO-ONLINE: phone full TOUR, queue101, reconnect, restart and durable stamps; 63 live optional quests and restart; all automated gates
