# ONLINE-VERIFY — Phố Cảng, 26/10/2026

**Kết luận hiện tại: NO-GO-ONLINE.** Đã dựng hai site, chạy máy chủ production trong Docker với dữ liệu giả lập và bốn trình duyệt thật; chưa đủ bằng chứng để chứng nhận toàn bộ bản mở tối nay. Không push, deploy, sửa DNS/tunnel/dashboard hay ghi dữ liệu production.

## Phạm vi và cách tái lập

- Nhánh `online-verify`. Đọc CLAUDE.md, KNOWLEDGE.md, FIX reports có trong base, C2A/B/C, QA-PC/MOBILE/MP/SEC2, RELEASE_CHECKLIST, GOLIVE_PLAN, OPS_DRILL_REPORT, TOUR_SCRIPT và `C:/Users/Admin/hp-world-work/phaseD/DEMO_DECISIONS.md`. Không thấy FIX-GAMEPLAY_REPORT trong base này.
- `npm ci` tại gốc đã thử: không có package.json/package-lock ở gốc. `npm ci` tại `server/` và `tools/qa/` thành công; không bỏ test do thiếu phụ thuộc.
- `node tools/qa/online_verify_build.mjs`: gọi buildPages thật từ Git, không sửa dist. Bản cuối: phocang `1ad88c96`, haiphong3d `ebfdae43` (khác biệt sau 1ad88c96 chỉ QA/KNOWLEDGE); mỗi site 2648 tệp, khoảng 1291.9 MiB. Xem [build-final.json](online-verify/build-final.json).
- Image `hp-online-verify:local` dựng bằng production Dockerfile ở `587028bb`; các commit sau không đổi server runtime. Compose dùng NODE_ENV=production, DB_SCHEMA=game, role hạn quyền hp_game, PostgreSQL17 cục bộ, migration đến200, read-only root, cap_drop ALL, restart unless-stopped, 2GiB. CAPACITY=100; hàng chờ thật.
- Chỉ bind loopback: web10920, game10921, PostgreSQL10922. Test startServer được remap vào10924–10947; một số HTTP stub sẵn có dùng listen(0). Không có ingress Internet.
- Chạy: `ONLINE_VERIFY_TOUR=1 ONLINE_VERIFY_DIST=<thư mục build phocang-final> node tools/qa/gpulock.mjs run --gpu igpu -- bash tools/qa/online_verify.sh`. Chrome thật, 1 process/4 contexts: 2 desktop1366×768, 2 mobile390×844 isMobile+hasTouch; GPU AMD Radeon890M, ANGLE Direct3D11, TIER1. Đây là kiểm chức năng, không phải chứng nhận FPS/thiết bị di động thật.

**Sai khác fixture phải giữ rõ:** không dùng production Supabase. JWT/JWKS và `/auth/v1/user` được fixture cục bộ xác thực cho UUID tổng hợp, còn transaction/session game chạy code thật. Turnstile dùng khóa thử; test HTTPS Cloudflare accept/reject thật cũng đạt. Trình duyệt nhận SDK session fixture, vì vậy chưa chứng minh click đăng ký ẩn danh qua dashboard/callback thật. Google là fixture liên kết cùng UUID. Hai tài khoản2/3 được seed tuổi tài khoản30ngày +10800giây chơi để thử DM theo chính sách trust hiện có, không hạ ngưỡng production. Local PG không có Supabase CA, fixture tắt requireSsl; không thử tunnel/TLS/SFU/Storage/VAPID/worker thật. REGISTER_PER_IP_DAY=1000 và WS_PER_IP=200 chỉ để 101 máy giả cùng loopback. Compose kiểm chức năng tương đương các giới hạn chính, **chưa phải cấu hình triển khai tối nay được xác nhận nguyên trạng**.

## Hành trình thực chạy

“Chưa đạt” dưới đây bao gồm thiếu bằng chứng, không mặc nhiên kết luận tính năng hỏng.

| Hạng mục | Kết quả | Bằng chứng/giới hạn |
|---|---|---|
| Build phocang URL trần online; haiphong3d solo | Đạt ở build và test | DEFAULT_SERVER=wss://play.phocang.app; NET_DEFAULT_ON=true chỉ phocang. Hai test resolve URL trần và unknown-host confirmation đạt. Bốn client gameplay dùng ?server loopback để không gọi production. |
| 100 người online, người101 chờ rồi vào | Đạt cục bộ | [compose-interim.json](online-verify/compose-interim.json):100 kết nối protocol,101 position1; đóng1, đợi hết cửa sổ resume thật,101 nhận WELCOME/WORLD/READY. Không phải100 Chrome hay load/FPS certification. |
| Ẩn danh → Google cùng tài khoản | Đạt fixture / chưa đạt live Auth |101 account qua endpoint session thật,3 Google fixture giữ UUID; không kiểm callback/đăng nhập Supabase thật. |
| 4 trình duyệt vào phố, thấy nhau | Đạt kết nối/replication | Mỗi client thấy≥3 peers; [browser.json](online-verify/browser.json), [PC1](online-verify/together-1.png), [PC2](online-verify/together-2.png), [mobile1](online-verify/together-3.png), [mobile2](online-verify/together-4.png). Ảnh together chụp sớm còn hộp consent trên mobile, không dùng làm chứng nhận hoàn thành UI mobile. Lượt chụp bổ sung bị hủy khi đang đợi khóa GPU độc quyền C2-P; không có ảnh street cuối. |
| Chat gần | Đạt câu có sẵn |3/3 peers nhận “Xin chào!” qua net thật; chưa chứng nhận hội thoại tự do toàn ma trận trust. |
| Kết bạn + tin riêng | Đạt cohort có trust | Code→redeem→friend list→DM_OPEN→nhận tin thật giữa2 client trưởng thành fixture. Người mới bị chặn DM đúng policy; không gọi đó là lỗi. |
| Lập Hội | Đạt | Click form thật; server trả leader/member; [club.png](online-verify/club.png), [journey-checks.json](online-verify/journey-checks.json). Chưa chứng nhận trọn cửa hàng/giải đấu/mùa/trụ sở Hội. |
| Nhiệm vụ nhóm đủ vai + thưởng chung | Chưa đạt | Chưa có replay 4client đủ vai và đối chiếu thưởng bền vững. Unit/server green không thay thế bước này. |
| Thiên phú chọn/học/đổi áp ngay | Chưa đạt trọn luồng | Mở app thật đạt, [talent.png](online-verify/talent.png);135 unit tests đạt. Chưa chứng minh học/respec và hiệu lực tức thì bằng4client. |
| Tour7điểm đến story.6.3 | **Chưa đạt** | Lượt6 hoàn thành story.1.1–story.2.3; dừng trên đường tới story.3.1, bộ điều khiển đi bộ kẹt cạnh ô tô. Không teleport/ACK giả/sửa clock. [JSON](online-verify/real-online-pc.json), [trace6](online-verify/attempt6-trace.log), [ảnh kẹt](online-verify/real-failure.png), [cảnh2.2](online-verify/tour-story.2.2.png). Đây là giới hạn replay/chướng ngại cần kiểm tiếp, chưa chứng minh người chơi không thể đi vòng. Lượt5 dừng thao tác ăn sau restart vì harness chưa vào lại phòng; không quy thành mất quest. Chưa có full touch replay trên mobile. |
| Lưu máy chủ, rớt mạng/reload | Đạt kết nối / tiến độ có kiểm giữa tour | drop→live và reload→live; tiến độ story.1.1 claimed +story.1.2 active/s4 giống hệt trước/sau docker restart thật; [trước](online-verify/progress-before-restart.json), [sau](online-verify/progress-after-restart.json). Tour tiếp tục sau restart. Chưa chứng nhận toàn bộ kinh tế/nhóm sau crash. |
| ≥4 loại Trải nghiệm | Chưa đạt | Chưa có4 luồng chơi hoàn chỉnh và receipt/reward được đối chiếu. |
| Phòng nội thất chung | Chưa đạt nhiều người | Tour có vào nội thất; chưa có4người cùng phòng/ghế/ra-vào được chứng nhận bằng browser. |
| Mic xung quanh + gọi | Chưa đạt | Chưa có SFU fixture/thiết bị mic hai chiều; không dùng audio giả để gọi là đạt. Probe bổ sung chưa chạy do cả2GPU đang có khóa C2-P độc quyền. |

## 16 quyết định demo

Tài liệu có thêm hàng tên hiển thị “Phố Cảng”; dưới đây là đúng16 quyết định từ Độ tuổi đến Điều kiện mở. “Chưa đạt” nghĩa là chưa đủ chứng nhận toàn bộ quyết định.

| # | Quyết định | Đạt/chưa | Đối chiếu |
|---|---|---|---|
|1|16+|Đạt kiểm tuổi|Server sửa tính tuổi nhỏ nhất khi chỉ có năm sinh;2009 teen,2008 teen,2007 adult tại2026;2010 bị chặn. Boundary tests tháng1/12 đạt.|
|2|Có link vào, tự tạo; queue/antibot/noindex|Chưa đạt trọn|Bare online build +101queue đạt; live anonymous/Turnstile/noindex/đóng mở đăng ký chưa chứng nhận cùng deployment.|
|3|PC + mobile|Chưa đạt trọn|2PC+2mobile emulation online đạt; full tour cảm ứng/thiết bị thật chưa đạt.|
|4|Hai tuần24/7|Chưa đạt|Lượt cục bộ không chứng minh vận hành14ngày.|
|5|Máy nhà, restart, backup ngoài máy, alert, status|Chưa đạt|Restart Compose và dữ liệu PG đạt; chưa thử backup ngoài máy/alert/status của deployment tối nay.|
|6|Bốn cách tiêu tiền, chỉ tiền game|Chưa đạt|Chưa chạy đủ cửa hàng/tủ đồ, mua thuê xe, vòng quay, gara tầng bằng browser/ledger.|
|7|Nhịp kinh tế vừa|Chưa đạt|Không có replay cân bằng2–3giờ/1ngày/1–3tuần.|
|8|Vòng quay odds/pity≤50/free daily/dedupe|Chưa đạt|Chưa replay kinh tế online đầy đủ.|
|9|Giữ tiến độ sang bản chính|Chưa đạt trọn|101accounts + tiến độ tour sống qua restart; chưa chứng nhận migration/restore production toàn bộ dữ liệu.|
|10|Mở hết nội dung ngày1|Chưa đạt|Content validator đạt143quests nhưng còn root content/story gate đỏ; chưa chứng nhận6chương~3giờ,12phụ,30ngày,8tuần và sự kiện ngày1. Tour mới không tự thay bằng chứng thời lượng cũ.|
|11|Mic gần/gọi, tuổi/link, ẩn IP, Cloudflare Realtime|Chưa đạt|Không có thử mic/SFU hai chiều trong môi trường này.|
|12|Góp ý ảnh/vị trí/lỗi + Zalo/Discord/khảo sát|Chưa đạt|Chưa replay đủ gửi feedback/đường dẫn nhóm/khảo sát của bản cuối.|
|13|Metrics có đồng ý; không lưu chat/voice ngoài báo cáo|Chưa đạt|Chưa xác minh cấu hình collector/consent/retention toàn deployment.|
|14|Tự kiểm duyệt + chủ dự án admin|Chưa đạt trọn|Nhiều authority/security test đạt; chưa diễn tập chủ dự án duyệt10phút/ngày trên deployment cuối.|
|15|VI+EN, NPC tiếng Việt/phụ đề Anh|Chưa đạt trọn|i18n validator đạt; chưa replay toàn nội dung và audio cả hai ngôn ngữ.|
|16|Mọi gate tự động + chủ dự án chơi1–2hPC/mobile|Chưa đạt|Gate root/net còn đỏ; không suy diễn task đã duyệt thành đã chơi nghiệm thu.|

## Sửa lỗi và kiểm thử

| Commit | Sửa | Kiểm chứng |
|---|---|---|
|e64b944a|Build network theo site, phocang online mặc định; giữ xác nhận host lạ|Pages32/32; bổ sung URL trần2/2; hai build release guard đạt.|
|587028bb|Server kiểm tuổi bảo thủ theo năm sinh, thống nhất UI|Operations+D9:13/13.|
|02ef525f|Test FIFO dùng thứ tự đến thật, không giả định Promise.all|Hai queue root tests chạy riêng2/2.|
|1ad88c96|Thẻ lưu nhân vật che điện thoại/Continue tour|Lượt4 tái hiện [ảnh](online-verify/attempt4-tour-blocked.png); lượt5 display:none khi phone mở, click lập Hội thật đạt, tour vượt story.1.2 đoạn từng bị che.|
|ebfdae43|QA hiểu lịch NPC0–24 là cả ngày, không đòi ca thay thế|Content validator đạt143quests/14steps/57dialogues/20NPC/14stamps.|

| Bộ kiểm | Kết quả | Log |
|---|---|---|
|Pages|32pass0fail|[pages-tests.log](online-verify/pages-tests.log)|
|Network hai site, URL trần/host lạ|2pass|[site-network-final.log](online-verify/site-network-final.log)|
|Wave7|42pass1skip|[wave7.log](online-verify/wave7.log)|
|Server focus core/D9/interior SEC2|11pass|[focused-server.log](online-verify/focused-server.log)|
|Server toàn bộ|819total:815pass2fail2skip|[server-full.log](online-verify/server-full.log); SO-9 script hold và Google file crash V8.|
|Google chạy riêng lại|13pass0fail|[google-rerun.log](online-verify/google-rerun.log); crash trước: jit_page allocations erase, không phải assertion Auth. Không biến lượt tổng thành green.|
|Root client|369total:355pass13fail1skip|[client.log](online-verify/client.log).2queue loader failures được chạy riêng xanh;11failure khác chưa đóng.|
|Net|457total:455pass1fail1skip|[net.log](online-verify/net.log): D16 xe không tiến1m quá150giây,40 trường hợp.|
|DOM client|9pass|[client-dom.log](online-verify/client-dom.log)|
|Talent unit|135pass|[talent-unit.log](online-verify/talent-unit.log)|
|i18n/content validator|Đạt sau sửa lịch NPC|[i18n.log](online-verify/i18n.log), [content-final.log](online-verify/content-final.log)|

Không cộng test chạy lại vào tổng rồi tuyên bố toàn bộ gate xanh. Hai server skip không được tính là kiểm PostgreSQL/security đã đạt trong lượt tổng. Thử PG Compose ở đây là bằng chứng riêng.

## Lỗi còn lại và điều kiện còn thiếu

1. **Gate chặn:** root content4(3), discover vị trí music-opera(1), dot3q_story(2), npc_talk binding(1), story2(4) vẫn đỏ. Có dấu hiệu contract cũ lệch tour mới nhưng chưa sửa/đối chiếu hết; không xóa assertion để chứng nhận.
2. **Gate chặn:** D16 traffic congestion không đạt. Cần sửa/đo lại trước khi nói “mọi cổng tự động đạt”. SO-9 đã có ngoại lệ trong báo cáo trước, vẫn được giữ rõ; Google crash cần kiểm môi trường Node nếu lặp lại.
3. **Hành trình chưa đủ:** tour PC dừng trên đường story.3.1 do bộ đi bộ kẹt cạnh xe; chưa đến story.6.3/bưu thiếp. Nhóm đủ vai/thưởng,4Trải nghiệm, shared interior nhiều người, học/đổi thiên phú tức thì, full tour mobile và mic hai chiều chưa có bằng chứng nghiệm thu cuối. Đặc biệt `js/talent/group/view.js` xuất mountGroupView/mountGroupSession nhưng tìm trong cây js không có nơi gọi/import chúng; không thể chứng nhận module preview thành hành trình nhiệm vụ nhóm đã tích hợp. Đây là gói tích hợp lớn cần xử lý trước mở bản đầy đủ.
4. **Cấu hình tối nay chưa chứng nhận:** Auth anonymous/callback, TLS/tunnel, SFU, private storage, VAPID, scheduled workers, offsite backup/alerts/status/owner/legal gates. Không thay đổi hạ tầng ngoài theo phạm vi task; các nhận xét live cũ trong C2B/GOLIVE_PLAN không phải kiểm lại hiện trạng hôm nay.

## Dọn môi trường

Harness đóng Chrome và nhả GPU lock trong finally, hạ project Compose riêng cùng volumes, xóa scratch chứa JWT/JWK/secret thử, dừng HTTP bằng trap. Lượt6 kết thúc FAIL do replay đi bộ; `compose-result.json` ghi cleaned=true. Kiểm lại: không còn container/volume của project hp-online-verify, không còn listener10920–10949 hay process Node của harness. Lượt7 chưa mở Chrome/Compose: đang đợi GPU, đã hủy process gpulock của chính task. Cả iGPU/dGPU được C2-P giữ khóa độc quyền (owner pid53492); không đụng khóa/process đó vì quy tắc gpulock chống treo driver/BSOD. Đây là lý do an toàn không chạy thêm probe/ảnh bổ sung. Giữ image/build TEMP và ảnh/log làm bằng chứng; không có khóa production trong báo cáo. [cleanup.json](online-verify/cleanup.json).

STATUS: NO-GO-ONLINE: gate root/net còn lỗi; chưa chứng nhận đủ hành trình và cấu hình vận hành tối nay
