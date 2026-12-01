# DEMO16 — kiểm 16 quyết định trước mở Phố Cảng

Ngày kiểm: 26/10/2026. **NO-GO: chưa chứng nhận đủ 16/16.** Nguồn quyết định: `C:/Users/Admin/hp-world-work/phaseD/DEMO_DECISIONS.md`; đối chiếu OV2 và OV3. Không push/deploy, không tác tử con, không truy cập dữ liệu người chơi thật.

Bằng chứng mới nằm tại `C:/Users/Admin/hp-world-work/phaseD/qa/`, tiền tố `demo16-` và thư mục `demo16/final/`. “Đạt local” chỉ áp dụng phạm vi ghi trong ô; không suy từ Auth fixture thành Auth live, DOM mobile thành điện thoại thật, hoặc mô phỏng thành thời gian chơi thực tế.

| Quyết định | Đạt? | Bằng chứng | Việc lúc mở |
|---|---|---|---|
| 1. Từ 16 tuổi, khai năm sinh | Đạt local | `demo16-auth.log`: 17/17, gồm D9 consent/tuổi/identity, giới hạn thay tuổi và phiên live; cổng đăng ký client trong `demo16-content-tests.log` | Đăng ký thật năm sinh dưới 16 phải bị chặn trước tạo nhân vật; thử 16–17 và 18+; DB chỉ lưu nhóm tuổi theo chính sách |
| 2. Link là vào, tự tạo account, không trần account; queue, bot, noindex, đóng/mở đăng ký | Đạt local; chưa live | Compose PG17 CAPACITY=100: 100 client, người 101 queue vị trí 1 rồi được nhận; 101 account qua restart. `demo16-site.log` 2/2; D9 fixture giữ account khi link Google | URL trần HTTPS/WSS; anonymous với Turnstile thật; token hết hạn/replay phải bị từ chối; Google callback giữ cùng account. Kiểm robots/meta noindex và admin đóng đăng ký chỉ chặn người mới, mở lại hoạt động; không đặt trần số account |
| 3. Máy tính và điện thoại | Chưa đủ thiết bị thật | Wallet browser 390×844 touch context và 1280×800; ảnh `wallet-vi.png`, `wallet-en.png`. OV3 có TOUR 7 điểm PC/mobile touch, chưa đủ thời lượng | Chạy PC và điện thoại vật lý từ URL trần, joystick/camera/phone/back, bàn phím ảo, reload/rớt mạng; ghi máy/GPU/tier/FPS và video TOUR liên tục |
| 4. Hai tuần, 24/7 | Chưa thể chứng nhận trước thời gian thực | Restart/queue local không chứng minh 14 ngày uptime | Ghi chính xác T0 mở và T0+14 ngày; probe độc lập HTTPS/game/DB readiness mỗi phút, trực xử lý ban đêm, báo uptime và mọi khoảng gián đoạn hằng ngày; không tự tắt ngoài cửa sổ đã thông báo |
| 5. Máy nhà, tự restart, backup hằng ngày ngoài máy, alert/status | Đạt restart local; chưa vận hành thật | Compose restart giữ account/đồ/tiền/gara. `demo16-tests-final.log`: ops preflight, không thực thi deploy/ACL. Log Compose ghi Telegram chưa cấu hình | Kiểm startup sau reboot và watchdog; dừng thử riêng game rồi quan sát hồi phục. Tạo backup mã hóa, xác nhận bản ngoài máy và restore vào DB/storage cách ly; kiểm hash/số account/ledger. Tắt probe thử để nhận cảnh báo từ ngoài máy; status công khai không phụ thuộc máy nhà |
| 6. Đủ bốn cách tiêu tiền, chỉ tiền game | Đạt HTTP/PG và Wallet DOM; chưa full-world | `demo16-economy.json`: mua/mặc, mua/thuê xe, quay, nâng xe ba tầng; replay cùng request chỉ 1 receipt, tổng ledger khớp số dư, restart giữ dữ liệu. `wallet-browser.json`: 5 thao tác UI có receipt thật; thuê kiểm qua HTTP. Vốn/Auth fixture được gắn nhãn | Tài khoản mới tự kiếm tiền, vào Ví từ điện thoại trong thế giới, mua/mặc và thấy người khác mặc; thuê/lấy xe/hết hạn, mua xe, nâng gara và quay. Kiểm không có cổng nạp/đổi tiền thật; lưu receipt, không sửa ledger |
| 7. Nhịp Vừa: bộ đầu 2–3h; xe 1/3–4/7/14–21 ngày | Đạt mô phỏng; chưa đo hành trình thật | `demo16-simulation.log`, `docs/economy/simulation.json`: bộ đầu 160 phút nghề, xe ngày 1/4/7/20. Tool nay fail nếu lệch các khoảng chủ dự án. Mô hình 120 phút nghề/ngày, quest hiện tại, vốn khởi điểm, quay tùy chọn; đối soát nguồn−tiêu từng ngày | Cohort mới không bơm tiền; đo lương ròng kể cả đi đường/chờ/lỗi và mọi nguồn/tiêu theo receipt. Đo bộ đầu 2–3h; theo dõi mốc ngày và phân vị số dư mỗi ngày, không suy 21 ngày thực từ mô phỏng |
| 8. Odds công khai, pity ≤50, free/ngày, trùng đổi tiền | Đạt local UI + PG mô phỏng | UI VI/EN có 98%/2%, pity50, hoàn 6.000/18.000. Mỗi chủ đề duyệt toàn bộ 10.000 giá trị RNG: 200 hiếm; service production với RNG/clock tiêm riêng chứng minh pity50, trùng hoàn6.000, chỉ một free chung và reset nửa đêm VN. HTTP server không tiêm RNG | So ảnh UI bản cuối với catalog server; thử free và lần trả phí bằng tài khoản thật; đối soát debit/refund/receipt, kiểm reset ngày VN qua job giám sát. Không quay 50 lần bằng tiền người chơi chỉ để thử |
| 9. Giữ tiến độ sang bản chính | Đạt local; chưa migration live | PG17 schema game runtime hp_game, migrations tới200; 101 account giữ qua restart; Wallet mua/mặc/gara/số dư giữ qua restart và reload | Backup ngoài máy trước migration; restore rehearsal cách ly; so số account, unlock, inventory và tổng ledger trước/sau; dùng migration tiến, không sửa migration đã áp hoặc reset dữ liệu |
| 10. Mở hết ngày đầu; 6 chương/~3h, ≥12 phụ, ≥30 ngày, ≥8 tuần, sự kiện | Chưa đủ thời lượng/nội dung toàn bộ | `demo16-content-tests.log` 18/18; server content4 authority đạt. OV3 TOUR 18 cảnh/7 điểm không phải chứng cứ 3h truyện, và chưa đạt timing TOUR. Unit không chứng nhận chơi toàn bộ | Trước mở phải replay thực mọi mạch truyện/phụ/ngày/tuần và sự kiện, ghi ID/receipt/thời lượng; kiểm `season.event.startAt` + duration14 ngày bao phủ đúng lịch mở. Không đóng mục này chỉ bằng đếm JSON hoặc thêm sleep vào runner |
| 11. Thoại gần/gọi; 16–17 opt-in, 18+ default; ẩn IP, Cloudflare | Đã sửa default tuổi; chưa audio/live | Commit voice: server gửi defaultProximity chỉ cho adult đủ quyền; client không tự capture; policy refresh không ghi đè lựa chọn. Voice server14/14 + client regression đạt. Cờ Compose vẫn mặc định OFF; không gắn nhãn OFF là đạt | Cấu hình provider/secret file backend và `HP_VOICE_ENABLED=true` qua môi trường nội suy Compose; giữ LOCAL_TEST=false. Hai mạng/thiết bị thử thoại gần và gọi hai chiều, PTT, block/mute/reconnect; getStats xác nhận codec/âm thanh, SFU/TURN relay, không host/srflx/raddr lộ IP. 16–17 không tự bật, adult nhận mặc định và cấp quyền trình duyệt bằng thao tác người dùng |
| 12. Góp ý ảnh/vị trí/lỗi + Zalo/Discord/khảo sát | Đạt API/consent local; chưa link cuối/E2E đầy đủ | Feedback client/server kiểm bounds, lọc bí mật, consent, ownership; `demo16-tests-final.log` và `demo16-client-final.log`. Chưa chứng nhận ảnh chụp trong thế giới và đích cộng đồng thật | Từ game gửi lỗi kèm ảnh/vị trí, kiểm nhận trong admin và quyền xem; mở Zalo/Discord đúng nhóm trên PC/mobile; gửi survey cuối phiên, kiểm hủy/hoãn và không chặn chơi. Chủ dự án cung cấp/kiểm các URL cuối, không tạo nhóm/tài khoản thay |
| 13. Analytics chi tiết có đồng ý; không giữ chat/voice ngoài báo cáo | Đạt contract/security local; chưa collector thật | Tests xác nhận không xếp event khi chưa consent, revoke xóa hàng chờ/phiên, lọc dữ liệu và hạn retention; chat thường không được giữ như evidence. Mic capture có opt-in/bounds/expiry | DevTools trước opt-in không có replay/upload; opt-in mới phát sinh; revoke làm sạch phiên và server theo policy. Kiểm job purge, quyền đọc collector và storage expiry; gửi chat thường rồi kiểm không lưu nội dung; báo cáo vi phạm chỉ giữ phần được phép, không ghi audio liên tục |
| 14. Tự kiểm duyệt + owner admin ~10 phút/ngày | Đạt local; chưa owner drill | `demo16-tests-final.log`: safety admin/retention, `demo16-auth.log`: tuổi/tombstone. OV3 có bộ safety PG thực; không thay thế thao tác owner | Owner đăng nhập trang quản trị qua đường riêng; report thử, lọc/tạm khóa, xem chứng cứ, xử lý/khôi phục/ghi audit; kiểm tài khoản thường bị403. Đặt lịch trực10 phút mỗi ngày và người xử lý cảnh báo, không xuất dữ liệu người chơi vào log QA |
| 15. VI/EN, giọng NPC Việt/phụ đề Anh | Đạt scan và Wallet VI/EN; chưa toàn bộ audio | `demo16-i18n.log`: keys/text/Unicode/placeholders OK; `demo16-content.log`: audit source; Wallet screenshot VI/EN; OV3 đã sửa6 fact tiếng Anh | Replay toàn bộ hành trình đổi VI↔EN; nghe từng NPC Việt, đối chiếu phụ đề Anh và cue timing, kiểm mobile/cỡ chữ lớn. Không chứng nhận audio chỉ từ manifest/scan |
| 16. Mọi gate + owner chơi1–2h PC/mobile và gật đầu | Chưa đạt | Các bộ mới đạt trong phạm vi dưới đây; OV3 full gates là bằng chứng kế thừa, không phải chạy lại toàn bộ tại HEAD DEMO16. Không có owner playtest/gật đầu; GROUP production vẫn thiếu adapter | Sau khi đóng các lỗi local còn lại: chạy full root/net/server/PG/Pages trên SHA cuối, TOUR liên tục đúng timing; owner chơi1–2h thật PC+điện thoại và ghi kết luận. Không thay owner bằng bot hoặc unit |

## Bộ kiểm đã chạy và phạm vi

- `npm ci --prefix server` và `npm ci --prefix tools/qa`: đạt, audit0 vulnerability.
- Server kinh tế/voice/feedback/content4/platform/safety/retention/ops: **48/48**, `demo16-tests-final.log`. Auth/tuổi: **17/17**, `demo16-auth.log`.
- Client kinh tế/voice/feedback/content: **18/18**, `demo16-client-final.log`; registration/privacy/story/TOUR acceptance contract: **18/18**, `demo16-content-tests.log`.
- Site/network **2/2**, `demo16-site.log`; i18n và source audit exit0. Đây không phải build/deploy bản cuối.
- Compose production cục bộ: PostgreSQL17, schema game, role hp_game, migrations200, CAPACITY100; JWT/JWKS/Google/Turnstile fixture, vốn20 triệu chỉ cho kiểm giao dịch. Mô phỏng pity/clock dùng account độc lập, không thay RNG hoặc giờ của HTTP server. Ảnh Wallet là DOM thật, không phải nghiệm thu đồ họa/FPS/world entry.
- Lượt Compose cuối bắt đầu **2026-10-26T13:44:12.364Z**, `status=PASS`, `demo16.status=PASS`, `cleaned=true`. Image `hp-demo16:local` được build từ base trước sửa voice (digest `sha256:d4a29840c538a22904e8084c51918f43cbd5629421db5373e0f1662a7b8d2017`); sửa voice được kiểm độc lập bằng server/client source tests, không nhận image này là toàn bộ HEAD cuối. Docker build hoàn tất theo log; PowerShell wrapper ghi exit1 do stderr progress, không dùng exit wrapper đó để khẳng định build thất bại/thành công.
- Runner server cuối dùng `--import ./tools/qa/demo16_ports.mjs`, tuần tự, cổng11740–11749. Compose/browser dùng11733–11735. Các lượt đầu chạy test theo cổng mặc định của repo; đã chạy lại bộ cuối trong dải được giao.

## Các gói sửa

1. `bfa339a4`: mặc định voice adult từ authority; server14/14 và client regression kiểm tuổi/thu hồi/quyền micro.
2. `e1f0e381`: cổng chấp nhận mô phỏng nhịp Vừa; chạy lại21 ngày với policy/content hiện tại, tái sinh bảng/JSON/biểu đồ.
3. `01c92a48`: runner live WebSocket cho HTTP economy, browser Wallet VI/EN với receipt PG, kiểm bốn cách tiêu/replay/restart/ledger/pity/ngày VN; port hook cho tests tuần tự. Log lỗi fixture cũ giữ lại, không tính PASS.

## Chặn còn lại không được chuyển hết thành “kiểm lúc mở”

- GROUP production vẫn thiếu authority.step/completion và inventory.reserve/consume trong `server/src/api/talents.js`; guard503 là đúng. Không thêm adapter giả hay bỏ guard. Chưa sửa và chưa replay đủ vai/thưởng đúng một lần trong lượt DEMO16 này. Hội đầy đủ cũng chưa được chứng nhận bởi thao tác chỉ tạo Hội.
- Nhịp kinh tế thực tế, truyện~3h/toàn bộ nội dung, TOUR đúng timing, full-world bốn cách tiêu, nghe toàn bộ NPC, owner drill và playtest vẫn thiếu chứng cứ. Đây là việc local/acceptance còn mở, không phải chỉ thiếu secret.
- Auth live/Turnstile/SFU, điện thoại vật lý/hai mạng, backup ngoài máy/alert/status, collector production và14 ngày uptime cần môi trường thật. Không triển khai hay tự đăng nhập/tạo tài khoản trong lượt này.

Các lượt thất bại giữ tại `demo16/`: conflict role của project cũ, thiếu phiên live, chọn đồ đã trúng khi quay, race chờ response browser, FK Auth của account mô phỏng. Những lỗi này thuộc fixture/runner; không hạ quyền/constraint production để vượt kiểm.

## Tái chạy cục bộ

```powershell
npm ci --prefix server
npm ci --prefix tools/qa
docker build -t hp-demo16:local -f server/Dockerfile .
$env:ONLINE_VERIFY_PORT_BASE='11733'
$env:ONLINE_VERIFY_PROJECT='hp-demo16-audit'
$env:ONLINE_VERIFY_IMAGE='hp-demo16:local'
$env:ONLINE_VERIFY_OUT='C:/Users/Admin/hp-world-work/phaseD/qa/demo16/final'
$env:ONLINE_VERIFY_DEMO16='1'
node tools/qa/online_verify_compose.mjs
node tools/economy_sim.mjs
```

Runner đóng Chrome/server, terminate WebSocket và `compose down --volumes --remove-orphans` trong finally. Chỉ dùng project disposable; không dùng tên project đang chạy việc khác. Không dùng `compose-result.json` cũ khi lượt mới chưa hoàn tất; kiểm `status`, `started` và `cleaned`.

Kiểm sau chạy: không còn container project `hp-demo16-audit`, không còn listener11730–11749; Chrome Wallet đã đóng qua finally. Không dừng tiến trình/container của tác vụ khác. Worktree chỉ chứa các commit local; không push/deploy. `demo16/EVIDENCE_INDEX.json` ghi SHA256 để đối chiếu bằng chứng bàn giao.
