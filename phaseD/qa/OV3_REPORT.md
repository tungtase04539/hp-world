# OV3 — chứng nhận online lượt 3, 26/10/2026

**Chưa đủ điều kiện mở bản đầy đủ.** Nhiệm vụ nhóm production vẫn trả HTTP 503; không có bằng chứng đủ vai và thưởng chơi chung. Không tắt tính năng để đổi kết luận. Không push/deploy.

## Phạm vi và cách chạy

- Nhánh `ov3`, worktree `C:/Users/Admin/hp-world-work/phaseD/ov3`. Đã đối chiếu OV2, ONLINE_VERIFY lượt 1, FIX/C2/GATE/G2, QA-PC/MOBILE/MP/SEC2, RELEASE_CHECKLIST, GOLIVE_PLAN, OPS_DRILL, TOUR_SCRIPT và quyết định demo.
- Root `npm ci` đã thử: EUSAGE vì repo không có package.json/package-lock.json; không tạo manifest giả. `server/npm ci` và `tools/qa/npm ci` đạt, các bộ test đã chạy thực tế.
- Production Docker Compose: PostgreSQL 17 tạm, schema `game`, runtime role `hp_game`, migrations tới 200, NODE_ENV=production, CAPACITY=100, queue bật. Chỉ bind loopback, cổng thử 10920–10949. Không ghi Supabase production.
- Auth là JWT/JWKS/Supabase fixture ký cục bộ, Turnstile test key. Có nới hạn mức theo IP cho 101 tài khoản trên một máy. Kết quả không chứng nhận Auth Google/Turnstile thật.
- Bốn context Chrome thật, 2 desktop + 2 điện thoại giả lập; dùng gpulock và launcher `.sh`. Không thay thế bằng bốn tab có chung storage. Không chứng nhận điện thoại vật lý hoặc FPS.
- Build hai site đạt: phocang mặc định `wss://play.phocang.app`, NET_DEFAULT_ON=true; haiphong3d solo/false. Site/network test giữ xác nhận khi chọn máy chủ lạ. Không sửa dist tay. Build cuối phocang ở TEMP `hp-ov3-final-auth`, nguồn `ddf46f5b`; hai-site build trước ở `9f151ce3`. Mỗi site 2649 file, khoảng 1291,9 MB.
- Image server production local được dựng trước các sửa client, build metadata `dev`; gameplay server trong image không thay đổi bởi các commit sửa client/owner script/test của OV3. Không tuyên bố image có cùng SHA với build client cuối.
- Bằng chứng tương đối dưới [ov3/](ov3/), bản đầy đủ sao chép tới `C:/Users/Admin/hp-world-work/phaseD/qa/ov3/`. Các lượt thất bại được giữ riêng.

## Hành trình và bằng chứng

| Hạng mục | Kết quả | Bằng chứng và giới hạn |
|---|---|---|
| URL trần phocang mặc định online; haiphong3d solo | Đạt build/test | `build-auth.log`, `build-sites.json`, `artifact-defaults.json` có SHA-256 file dist, site_network trong Pages; TLS/WSS thật kiểm lúc mở |
| 100 người + người 101 chờ, được vào khi có chỗ | Đạt | `attempt2/compose-result.json`, lặp ở các lượt Compose; 100 protocol clients, người 101 queue position 1 rồi được admit |
| Anonymous → Google giữ tài khoản | Đạt fixture | `googleFixtureKeepsAccount:true`, 101 accounts sống qua restart; chưa phải OAuth live |
| Bốn client thấy nhau | Đạt | `attempt2/browser.json`, [PC](ov3/attempt2/together-1.png), [mobile](ov3/attempt2/together-3.png); mỗi client thấy ít nhất 3 peer |
| Chat gần + bạn bè + tin riêng | Đạt có điều kiện fixture | `attempt2/journey-checks.json`: 3 người nhận chat; DM nhận sau kết bạn với cohort đủ độ tin cậy, không bỏ gate tài khoản mới |
| Lập Hội | Đạt thao tác tạo | [club.png](ov3/attempt2/club.png); không suy rộng thành nghiệm thu toàn bộ hoạt động/thi đấu/cửa hàng Hội |
| Nhiệm vụ nhóm đủ vai + thưởng chơi chung | **Không đạt** | `attempt2/group-create.json`, `journey-checks.json`: group_create 503; chưa tới join/start/finish/reward |
| Thiên phú chọn/học/đổi áp ngay | Đạt bốn client | `talents/talents.json`; [học](ov3/talents/talent-learn-4.png), [đổi](ov3/talents/talent-respec-4.png). craft.t1 tạo preview QUAN, đổi sang trade.t1 bỏ hiệu ứng ngay, mỗi người đúng 1 phí 30.000. Fixture cư dân đã mở 6 chương/có vốn và quán, không fixture hiệu ứng/receipt |
| TOUR PC đủ 7 điểm tới story.6.3 | Đạt chức năng | `attempt2/real-online-pc.json`: đủ 18 cảnh, errors=[], 1182,696 giây; [bưu thiếp 7/7](ov3/attempt2/postcard.png). Điều khiển thật, không teleport/ACK giả |
| TOUR thời lượng 27–33 phút | **Chưa đạt cả hai** | PC 19:42,696; điện thoại 23:39,017 (gồm restart giữa chuyến). Không thêm thời gian chờ giả để đạt mốc; cần nghiệm thu lại nhịp trải nghiệm |
| TOUR điện thoại trên build cuối + restart giữa chuyến | Đạt chức năng | `phone/real-online-phone.json`: complete=true, 18 cảnh, 1419,017 giây, errors=[]; touch, tier 1/RTX 4060. [Bưu thiếp 7/7](ov3/phone/postcard.png). `phone/browser.json`: mất phản hồi refresh đã commit, phục hồi qua Supabase fixture cùng account, restart/reload ở story.3.1 giữ đúng tiến độ |
| ≥4 loại Trải nghiệm | Đạt 5 loại | `places/browser.json`: mall, shop, chess, checkin, fishing; [cửa hàng](ov3/places/shop-receipt.png), [cờ](ov3/places/chess-award.png), [câu cá](ov3/places/fish-sale.png). UI và receipt/reward thật, replay không trừ/thưởng trùng; có fixture vị trí đến nơi/vốn, không chứng nhận di chuyển liên tục |
| Phòng nội thất chung | Đạt | [bốn người cùng phòng](ov3/places/interior-four-1.png), movement/chat replicate; đủ 16 thì người 17 vào shard khác |
| Rớt mạng rồi vào lại, reload | Đạt | `attempt2/browser.json`: reconnected/reloadOnline; tiến độ server được giữ |
| Máy chủ restart giữ dữ liệu | Đạt dữ liệu local | Compose kiểm 101 accounts sau restart; `phone/browser.json` midTourRestart story.3.1/reloaded=true, sau đó hoàn tất cả TOUR |
| Thoại mic xung quanh + gọi | **Chưa đạt chứng nhận** | G2-VOICE hiện mặc định HP_VOICE_ENABLED=false, UI “Thoại sắp mở”. Không tính safe-off là mic đạt; SFU/mic thật phải kiểm lúc mở, đồng thời cấu hình phát hành phải bật đúng quyết định tuổi |

Các lượt `attempt1`, `phone-failed-boot`, `phone-failed-touch`, `phone-reminder-intercept`, `talents-failed-fixture` là thất bại/fixture sai đã giữ lại, không cộng vào PASS. `attempt2/compose-result.json` tổng thể FAIL do group_create dù TOUR PC hoàn tất. `places/`, `talents/`, `phone/` có PASS và cleaned=true riêng; `phone/` là một mobile TOUR, không thay thế chứng nhận bốn client của attempt2.

Đối chiếu bảy điểm theo TOUR_SCRIPT (PC):

| Điểm | Cảnh/việc đã thực hiện | Kết quả |
|---|---|---|
| 1. Nhà hát lớn | story.1.1, nói chuyện/nhìn/đi/chạy, tem/fact | Đạt chức năng |
| 2. Quán cô Nụ trong nhà | story.1.2–1.3, vào phòng, ghế, gọi món/trả tiền/ra phố | Đạt chức năng |
| 3. Quán Hoa | story.2.1–2.3, ảnh, bản đồ/tìm kiếm, tem/fact | Đạt chức năng |
| 4. Tượng Lê Chân | story.3.1–3.3, vị trí chụp/đối thoại | Đạt chức năng |
| 5. Hồ/phố Tam Bạc | story.4.1–4.3, chuyến xe ôm, phân biệt hồ/sông, tự lái/đèn đỏ | Đạt chức năng |
| 6. Chợ Sắt | story.5.1–5.3, mở quán, mua nguyên liệu, nấu/bán thử, gọi xe | Đạt chức năng |
| 7. Ngoài cảng, về Nhà hát | story.6.1–6.3, cổng cảng/cẩu, trà đá, chọn thiên phú, tem và bưu thiếp | Đạt chức năng, [ảnh 7/7](ov3/attempt2/postcard.png) |

TOUR dùng điều khiển thật, quan sát state/ACK server; không dùng quest-skip để lấp cảnh. Máy quay/tem/fact/bưu thiếp có cổng tự động và luồng tương tác, chưa có video nghiệm thu từng góc quay. `fixture:false` trong runner chỉ nghĩa không giả thao tác TOUR; Auth của toàn phiên vẫn là fixture như nêu trên. `publicEntry:false` cũng được giữ nguyên trong bằng chứng, không nhận là đăng nhập public thật.

## Cổng tự động

| Bộ kiểm | Kết quả cuối | Bằng chứng |
|---|---|---|
| Server đầy đủ | 828 pass / 831, 3 skip, 0 fail | `server-final.log`; thay cho lượt đầu SO-9 fail |
| PostgreSQL 17 + D14 thực | **63/63**, không skip | `pg-final.log`; boot/query/migrations/security RLS và runtime privilege. Hai lượt PG lỗi fixture cũ giữ ở `pg.log`, `pg-fixed.log` |
| Net đầy đủ sau sửa identity | 458 pass / 459, 1 skip, 0 fail | `net-final.log`; D16 stalledOver150=0 |
| Root/client | 357 pass / 358, 1 skip, 0 fail | `final-gates/client.log` |
| Client DOM | 9/9 | `final-gates/client-dom.log` |
| Client/server raw | 2/2 | `client-server.log`; tách khỏi browser loader để PGlite nhận đúng môi trường |
| Talent unit | 135/135 | `final-gates/talent-unit.log` |
| Pages/wave7 sau sửa identity | 83 pass / 84, 1 skip, 0 fail | `pages-auth-final.log` (387,8 giây); lượt trước `pages-final.log` cũng đạt |
| Acceptance contract/content/runtime | 10/10 | `acceptance.log` |
| Content, i18n, assets, water BFS | Exit 0 từng bộ | `final-gates/*.exit`; source audit `prose-audit-fixed.log` không còn lỗi |
| Reminder DOM + navigation | 8/8 | `reminder-fixed.log` |
| Identity race/multitab/stale-store | 11/11 | `identity-race-fixed.log` |
| QA navigation/runner | Đạt | `runner-current.log` |
| Diag lite/full bản cuối | Đạt cả hai, 0 lỗi JS | `diag/lite.log`, `diag/full.log`, exit 0; Radeon 890M, tier 1/3; kiểm hình học ở `server=off`, online kiểm độc lập qua Compose |

Ba skip server: PG boot và D14 đã chạy thật ở bộ PG 63/63; Cloudflare Siteverify live giữ cho kiểm lúc mở. Các skip điều kiện asset/outfit/manual của client/Pages/net vẫn là skip, không đổi nhãn thành PASS. Cổng tự động đạt không thay thế bằng chứng tính năng production.

Lượt diag đầu chưa truyền server=off nên online-default artifact gọi endpoint public và bị CORS; đã dừng và giữ `diag-default-online-failed/`, không dùng lượt đó làm PASS. Lượt cuối chỉ kiểm cục bộ. Không có bằng chứng ghi dữ liệu production thành công; các lượt Compose đều dùng DB/JWKS thử.

## 16 quyết định demo

Nguồn: `C:/Users/Admin/hp-world-work/phaseD/DEMO_DECISIONS.md` (24/10), không có bản trong `memory/`. Tên hiển thị **Phố Cảng** đạt qua UI/bưu thiếp; đây là nhãn sản phẩm, ngoài 16 câu quyết định bên dưới. “Chưa đủ” nghĩa chưa được chứng nhận đầy đủ, không khẳng định mọi phần trong mục đều hỏng.

| # | Quyết định | Đạt/chưa và bằng chứng còn thiếu |
|---|---|---|
| 1 | Từ 16 tuổi | Đạt cổng tuổi cục bộ theo bộ Auth/safety; năm sinh/luồng đăng ký thật kiểm lúc mở |
| 2 | Có link là vào, tự tạo tài khoản; hàng chờ/chống bot/noindex/đóng mở đăng ký | Đạt artifact + queue 101; **kiểm lúc mở** Auth/Turnstile/noindex/registration toggle thật |
| 3 | Máy tính và điện thoại | Đạt bốn context, TOUR đủ PC + mobile touch; **chưa đủ** thiết bị vật lý/FPS |
| 4 | Hai tuần, 24/7 | **Kiểm lúc mở**, không chứng nhận 14 ngày uptime từ lượt local |
| 5 | Máy nhà, tự khởi động, backup ngoài máy, cảnh báo/trạng thái | Restart local đạt; **kiểm lúc mở** backup/alert/status/watchdog thật; không chạy sửa ACL/Docker thật |
| 6 | Đủ bốn cách tiêu tiền, chỉ tiền game | **Chưa đủ** browser replay đủ mua/tủ đồ, xe mua/thuê, vòng quay, gara tầng. Shop/mall/fishing và ledger tests không thay thế cả bốn luồng |
| 7 | Nhịp kinh tế Vừa, từ 2–3 giờ tới 2–3 tuần | **Chưa đủ** phép đo hành trình thu nhập/chi tiêu dài; không suy ra từ fixture có vốn |
| 8 | Vòng quay công khai tỷ lệ, pity ≤50, miễn phí/ngày, trùng đổi tiền | **Chưa đủ** đối chiếu cả UI lẫn ledger bằng lượt browser phát hành cuối |
| 9 | Giữ nguyên tiến độ khi ra bản chính | Đạt lưu/reload/restart local và migrations tests; **kiểm lúc mở** quy trình migration/backup dữ liệu thật |
| 10 | Mở hết ngày đầu, 6 chương/~3h, ≥12 phụ, ≥30 ngày, ≥8 tuần, sự kiện | Content gates đạt; TOUR 18 cảnh đạt PC; **chưa đủ** chứng nhận mọi nội dung/chơi đủ thời lượng và sự kiện đầu ngày |
| 11 | Mic xung quanh/gọi, tuổi 16–17 opt-in, 18+ mặc định, ẩn IP, Cloudflare | **Chưa đạt** mặc định voice đang OFF; không có audio E2E. SFU thật **kiểm lúc mở**; phải bật đúng chính sách tuổi trước chứng nhận |
| 12 | Góp ý ảnh/vị trí/lỗi + Zalo/Discord/khảo sát | **Chưa đủ** kiểm link cuối và gửi đủ luồng trên bản phát hành; liên kết bên ngoài **kiểm lúc mở** |
| 13 | Số liệu chi tiết có đồng ý, không lưu chat/voice ngoài báo cáo | Security/consent tests đạt; collector/retention/consent thực **kiểm lúc mở**, chưa chứng nhận vận hành thật |
| 14 | Tự động kiểm duyệt + chủ dự án duyệt admin hằng ngày | Safety/PG integration đạt; **chưa đủ** chủ dự án diễn tập admin trên bản cuối; lịch trực **kiểm lúc mở** |
| 15 | Việt + Anh, giọng NPC Việt/phụ đề Anh | i18n/source scan đạt, sửa 6 fact tiếng Anh; **chưa đủ** nghe NPC và replay toàn bộ VI/EN cuối |
| 16 | Mọi cổng tự động + chủ dự án chơi 1–2h PC/điện thoại và gật đầu | Các cổng local có kết quả ở trên; **chưa đạt** vì GROUP và các khoảng trống chức năng, chưa có bằng chứng owner playtest/gật đầu |

Bổ sung Hội và tính năng nền cũng thuộc phạm vi “đầy đủ”: tạo Hội không chứng nhận các hoạt động/thi đấu/Hội shop, và unit không chứng nhận nhóm đủ vai. Chưa dùng các phần này để tuyên bố GO.

## Các gói đã sửa trên nhánh

1. `7d77ea70`: tọa độ Trải nghiệm nhạc sĩ theo NPC thật (58,58), thêm regression discovery.
2. `9f151ce3`: sửa sáu tiêu đề fact TOUR tiếng Anh hỏng; source audit dùng đúng tên file để giữ whitelist theo manifest. Audit/build đạt.
3. `628dd37a`: bốn script owner giữ cửa sổ qua Wait-Dong trong finally; SO-9/parse đạt. Chỉ ACL dry-run với file TEMP tổng hợp, không đổi hạ tầng.
4. `9518b093`: reminder lưu nhân vật tuân thủ trigger 10 phút/mốc kinh tế/snooze; regression DOM đạt.
5. `ddf46f5b`: refresh rotation mất phản hồi phục hồi bằng identity đã xác minh cùng account; không lặp token đã thu hồi, không ghi đè khi đổi account. 11 regression đạt.
6. `7de3a6c8`: QA tách raw server tests khỏi DOM loader; parameter hóa output/cổng/project, tái sử dụng TOUR thật; kiểm năm Trải nghiệm và bốn client đổi thiên phú; PG fixture dọn cả schema game trong DB local hp_test và kiểm DB ping độc lập với liveness health. PG 63/63, QA runner 6/6.

## Chặn và việc còn lại

- **GROUP là lỗi production thực, không phải hạ tầng ngoài**: `server/src/api/talents.js` thiếu `authority.step/completion`, `inventory.reserve/consume` và `policy.canJoin`. G2 chỉ nối adapter Hội. Phải tạo bằng chứng hành động thật, nguyên liệu từng ID, timing/hoạt động từng người và transaction receipt; không dùng fixture authority để vượt guard. Cần replay đủ vai, hoàn tất và thưởng đúng một lần sau khi triển khai. Xem `phaseD/talent/impl/GROUP/INTEGRATION.md` và `phaseD/c2/G2-GROUP_REPORT.md`.
- **Voice OFF không đáp ứng quyết định demo**. Chưa có mic hai chiều ở môi trường này; không được đổi nhãn “an toàn khi tắt” thành tính năng đạt. Kiểm SFU thật thuộc lúc mở, không coi thiếu khóa hạ tầng là lỗi local riêng.
- TOUR đủ 7 điểm cả PC/mobile nhưng cả hai chưa đạt thời lượng 27–33 phút. Mobile đã vượt restart/refresh fault; không chỉnh nhịp bằng sleep của kịch bản.
- Các luồng toàn bộ kinh tế/nội dung/Hội/audio/owner playtest ở bảng 16 vẫn thiếu bằng chứng; không đủ cơ sở nói “mọi tính năng đạt”.

## Danh sách kiểm 5 phút lúc mở — chỉ hạ tầng thật

1. **Phút 0–1:** URL trần phocang → đúng build và WSS/TLS play.phocang.app; haiphong3d solo. Anonymous/Turnstile test rồi Google link/callback giữ account; noindex, quyền đóng/mở đăng ký, legal/support links. Không in khóa.
2. **Phút 1–2:** Liveness và DB readiness riêng, runtime role/migrations đúng, CAPACITY=100/queue bật; xem lỗi 429/5xx, resume/reconnect; kiểm tunnel và thông báo restart.
3. **Phút 2–3:** Hai thiết bị/hai mạng thử thoại xung quanh + gọi, PTT/mute/block/reconnect; 16–17 opt-in, 18+ mặc định bật; ICE/SFU không lộ IP người chơi. Chưa bật đúng thì chưa mở đầy đủ.
4. **Phút 3–4:** Private storage URL/quota, VAPID push được phép, worker/outbox; snapshot backup ngoài máy mới nhất và bằng chứng restore drill; cảnh báo sập, status page/watchdog hoạt động.
5. **Phút 4–5:** Chat/bạn/Hội/thiên phú/checkpoint TOUR nhanh; feedback ảnh + vị trí, link Zalo/Discord/survey; analytics chỉ sau consent và không ghi chat/voice tùy tiện; chủ dự án trực admin. Checklist này không thay thế playtest 1–2 giờ đã yêu cầu.

## Kết thúc và bàn giao

Đã đóng Chrome qua finally, dừng HTTP và Compose thử; kiểm lại không còn listener cổng 10920–10949, các project OV3 đã dọn. Không dừng container/Supabase của tác vụ khác. Không push/deploy. Báo cáo và ảnh được bàn giao ở đường dẫn tuyệt đối yêu cầu; 268 file bằng chứng đã đối chiếu SHA-256 giữa nguồn và đích, có `ov3/EVIDENCE_INDEX.json`. Các artifact sinh chỉ là bằng chứng cục bộ, không phải bản phát hành.

STATUS: NO-GO-ONLINE: nhiệm vụ nhóm production 503; voice mặc định OFF; TOUR chưa đạt thời lượng và các luồng đầy đủ còn thiếu bằng chứng nghiệm thu.
