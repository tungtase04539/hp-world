# Báo cáo an toàn máy chủ nhà — Phố Cảng D3

Ngày kiểm: 24/10/2026, worktree `phaseD/d-ops`, nền `dot3q`. Không bật production, không mở tunnel, không đổi firewall/Defender/Task Scheduler hay ACL bí mật thật, không cài phần mềm hệ thống, không dùng token cảnh báo sẵn có. ACL chỉ được thử trên một tệp nháp tự sinh rồi xoá. Có bản tại `C:/Users/Admin/hp-world-work/phaseD/AN_TOAN_MAY_CHU.md`.

**Kết luận:** lớp Docker/game D3 có bằng chứng thử cục bộ; **chưa thể chứng nhận toàn máy an toàn để mở demo**. Các listener ngoài loopback có sẵn, sao lưu thật ra ngoài máy, Cloudflare, ACL và kiểm thử chủ máy còn phải xử lý/xác nhận. Không có thay đổi hay tắt dịch vụ thuộc dự án khác.

| Kiểm | Kết quả | Bằng chứng / giới hạn |
|---|---|---|
| D3 không publish Internet/LAN | Đạt trên bộ test | Docker inspect portal: chỉ127.0.0.1:9668/9669. Game/DB không publish; không tunnel nào chạy trong thử nghiệm. |
| Toàn máy không có listener0.0.0.0 ngoài Windows | **Chưa đạt** | `Get-NetTCPConnection -State Listen`: cổng3000(node),8193(python trên::),27036(Steam),54321–54323(Docker backend/Supabase có sẵn). Không tự sửa/tắt; chủ máy cần kiểm dịch vụ và firewall theo nhu cầu. Windows135/445/5040/5357/7680/496xx cũng có sẵn. |
| Router/Internet không có port-forward | Chưa kiểm độc lập | D3 không tạo mapping/UPnP; cần chủ máy xem router và thử từ mạng ngoài. Localhost publish không tự chứng minh trạng thái router/toàn máy. |
| Cô lập Docker | Đạt | Runtime inspect: User=node, ReadonlyRootfs=true, Privileged=false, CapDrop=[ALL]; no-new-privileges. Game chỉ internal edge/backend/adminlink; DB chỉ backend. Portal mới ra mạng và TLS egress cố định; không C:/user/docker.sock mount. |
| CPU/RAM/log | Đạt cấu hình và inspect | game4CPU/2GiB, DB2CPU/1GiB, portal0.5CPU/128MiB, một tunnel0.25CPU/256MiB =6.75CPU/3.375GiB. Restore nháp0.5CPU/512MiB. Docker log10MB×5/container. Không đo hiệu năng toàn game ở D3. |
| Hạn mức lưu trữ | Đạt ở mức ứng dụng/giám sát; còn giới hạn | Ảnh≤10GB +10.000tệp, cảnh báo80%; tổng PG+game-data10GB kiểm mỗi vòng, chạm ngưỡng dừng game. Không phải quota vật lý Windows/Docker: WAL/log/ảnh/pull có thể tăng giữa hai lần kiểm; cần ổ dành riêng và kiểm dung lượng thật. |
| Dự phòng cho Windows | Đạt bài thử có kiểm soát | Còn dưới 5 GiB trên ổ theo dõi thì dừng game và bỏ dấu giám sát. Bài thử nâng ngưỡng trong cấu hình riêng của bộ Docker test để kích hoạt, không làm đầy ổ thật; xác nhận game dừng và supervisor được tắt. |
| Dung lượng ổ C thực tế | **Cần chủ máy xử lý/xác nhận** | `Get-PSDrive C`: khoảng 889 GiB đã dùng, 63,9 GiB còn trống (6,7%). Watchdog test đã ghi `Disk free below 20%` vào log, chứng minh nhánh cảnh báo ổ thật hoạt động. Không tự xoá tệp cá nhân hay prune Docker toàn máy. |
| Sập/treo tự phục hồi | Đạt Docker thật | Giết Node bằng SIGKILL → restart; SIGSTOP Node → watchdog → HTTP+WS PING/PONG tốt. Đóng băng toàn bộ DB bằng Docker pause, xác nhận HTTP health lỗi rồi bật watchdog → DB/game phục hồi. Lệnh dừng/cập nhật đợi thao tác watchdog đang chạy, tránh tranh nhau khởi động lại. |
| Tunnel reconnect | Có script, **chưa thử mạng thật** | cloudflared tự reconnect; watchdog tuỳ chọn kiểm `cloudflared tunnel --metrics 127.0.0.1:20241 ready` rồi restart. CLI đã kiểm `--help` trong container không có mạng. D3 không mở tunnel để thử. |
| Khởi động Windows | Script đạt cú pháp/dry-run, chưa cài | `cai-tu-phuc-hoi.ps1 -Xem`: AtLogOn/current user/Limited. Không lưu mật khẩu. Cần chủ máy bật Docker cùng đăng nhập, chạy lệnh cài rồi kiểm qua một lần đăng nhập lại. Không hứa chạy trước đăng nhập. |
| Sao lưu mã hoá/14bản/restore | Đạt thử cục bộ | AES-256-GCM, khoá32byte tệp riêng, tamper/wrong-key tests; dump→encrypt→decrypt→restore Postgres17 không mạng30bảng; đọc lại `.hpb` và restore lần nữa30bảng. Chỉ prune sau thành công; copy/restore lỗi báo thất bại. |
| Bản sao thật ra ngoài máy | **Chưa có bằng chứng** | Test dùng thư mục mô phỏng. Chủ máy tự chọn OneDrive riêng/ổ ngoài, khoá riêng offline, kiểm đồng bộ xong và thử restore từ bản ngoài máy. Không dùng lịch/backup `.dump` cũ cho demo D3. |
| Cảnh báo | Tuỳ chọn đã viết, chưa gửi thật | Chỉ đọc alertFile chủ máy điền; Telegram. Không lấy token có sẵn; lỗi mạng không in token. Không phát hiện/nhắn được mất điện/mạng hoàn toàn từ chính máy nhà; cần uptime checker ngoài nhà. |
| Đăng ký16+/bot/CCU/WS/chat | Đạt kiểm tự động | Public mode mặc địnhfalse. Năm sinh từ chối<16 trước DB, chỉ lưu band. Không trần account; hạn mức IP/ngày atomic HMAC. Turnstile Siteverify kiểm success/hostname, fail closed; thiếu secret dùng nonce PoW17bit/IP/120s/one-use. Compose500CCU qua queue cũ; socket/IP64 + chat limiter/filter. Test socket thứ2 bị429 và nhả đúng khi đóng. |
| Ảnh người chơi | Đạt decoder/API test | PNG/JPEG/WebP thật≤2MB/16Mpixel; decode/re-encode PNG≤1920px bỏEXIF/XMP, xử lý tuần tự; tên ngẫu nhiên, ngoài thư mục web, không thực thi. SVG/ảnh hỏng/quá cỡ bị từ chối; upload cần JWT,5/h. |
| Admin/tổng hợp góp ý | Đạt lựa chọnlocalhost | API quản trị trên cổng game404, không token401 trên admin; ingress whitelist không cóadmin. Danh sách ảnh chỉ admin port có token. Không triển khai Access từ xa vì lựa chọnlocalhost đáp ứng phạm vi; không tự mở đường vào quản trị. |
| Status/bảo trì/noindex | Đạt API test | `/status`, `/v1/status`, online làm tròn chục, lịch/thông báo lưuDB; admin đóng/mở đăng ký, broadcast trong game, chặn join lúc bảo trì. HTTP X-Robots-Tag và meta noindex trang game. Không coi noindex là bảo mật hoặc status cùng nhà là uptime độc lập. |
| Bí mật/ACL | Script ACL đạt trên tệp nháp; **ACL bí mật thật chưa xác nhận** | Build whitelist loại .env/key/pem; test tạo khoá riêng, không đọc .env thật. Thử script ACL trên tệp nháp: Protected=true, Rules=1, OwnerOnly=true, rồi xoá tệp nháp. Chủ máy tự áp dụng cho bí mật thật. Không in/commit khoá, giữ pepper/DB password. |
| Phụ thuộc/image | npm đạt; image **chưa quét** | `npm audit --omit=dev --json`: info/low/moderate/high/critical=0. sharp nâng và ghim0.35.5 sau audit phát hiện bản cũ. Base Node/Postgres/cloudflared ghim digest. DockerScoutv1.20.4 có sẵn nhưng `scout cves` yêu cầu đăng nhập; không đăng nhập/càiscanner mới. |
| Windows bảo mật | Đạt trạng thái quan sát | `Get-NetFirewallProfile`: Domain/Private/Public=True. `Get-MpComputerStatus`: AntivirusEnabled=True,RealTimeProtectionEnabled=True. D3 không đổi chúng. |
| Diag full/lite, 0 lỗi JS | **Chưa xác minh — chưa chốt D3** | QA đã chờ khoá dGPU tổng cộng hơn một giờ. Khoá vẫn do tác vụ khác giữ; dừng riêng tiến trình D3 đang chờ, không dừng tác vụ giữ GPU và không vượt khoá. Cần chạy lại `bash server/ops/test-d3.sh` khi có GPU. |
| Mic ẩn IP/không UDP về nhà | Không thay đổi/không chứng nhận | BộD3 không mở portUDP, compose không publishUDP. Luồng CloudflareRealtime thuộc gói thoại; cần pha gộp kiểm từ hai mạng, không suy ra đã đạt chỉ từ cấu hìnhD3. |

## Lệnh và bằng chứng tái chạy

- `node server/test/operations_docker.mjs`: project `hp-d3-test-PID`, cổng 9668/9669, env/keys sinh mới riêng, không profile tunnel; finally down chỉ bộ test và volume của nó. Bảy dòng PASS: isolation/resource limits, SIGKILL, encrypted backup/restore 30 bảng, restore artifact 30 bảng, SIGSTOP watchdog, DB pause recovery, critical disk reserve. Không bật production. Test từ chối env thật/cổng thật, bỏ biến môi trường và bí mật kế thừa, dùng Docker context cục bộ trong tiến trình test. Không lặp đồng thời vì cổng/subnet test cố định. Container/volume/image thử đã dọn, không prune dự án khác.
- `node --test server/test/operations.test.js server/test/ops_static.test.js`: **20 test, 20 đạt, 0 lỗi** (10 test D3 + 10 kiểm vận hành, gồm thử ACL thật trên tệp nháp).
- `node --test tests/net/registration_public.test.mjs`:2đạt; `node --import ./tests/net/register.mjs --test tests/net/age_playtime_ui.test.mjs`:16đạt. TuổiUI cũ chờ bước hỏi chính sách đăng ký mới.
- `node --test tests/pages/*.test.mjs tests/wave7*.test.mjs`:70đạt,1bỏqua,0lỗi; giữHPW_NO_DEPLOY=1, test guard dừng trướcwrangler. Không deploy/push.
- `npm test`: **645 đạt, 1 bỏ qua, chỉ SO-9 lỗi** (ngoại lệ chủ dự án cho phép); log `server/data/d3-npm-final.log`. Các kiểm bổ sung sau đó nằm trong nhóm 20/20 ở trên; test UI tuổi/đăng ký/chính sách đạt 24/24.
- Bộ client mở rộng với loader chuẩn, chạy tuần tự: 400/401 đạt; microbenchmark đường/ổ gà vượt ngưỡng 2 µs trên máy đang bận. Test đăng ký/tuổi đều đạt, không sửa hoặc nới ngưỡng hiệu năng không liên quan D3.
- Diag full/lite **chưa chốt 0 lỗi JS**. Lần full đầu phát hiện đầu vào QA thiếu `audit/herokit_keep_v1.json` và `assets/flowerbed_a.glb`, có lỗi tải tài nguyên. Đã khôi phục tệp herokit đúng từ HEAD và chép hai bản GLB full/lite có sẵn từ workspace chính vào thư mục bị gitignore; không sinh hoặc sửa mô hình. Herokit kiểm lại 718/718 khớp. Lượt chạy lại bị chặn ở khoá GPU, đã dừng tiến trình chờ để bàn giao an toàn; không còn HTTP server/Chrome của D3. Script QA kiểm đầu vào trước khi xin khoá và chạy hai chế độ tuần tự, không đo hiệu năng toàn game.
- `git diff --check`; parse mọi `server/ops/*.ps1`:0lỗi. ScriptPowerShell cóUTF-8BOM choWindows5.1.

Log cục bộ ở `server/data/d3-*.log` bịgitignore, không chứa khoá. Scout log chỉ ghi yêu cầu đăng nhập. Không dùng token thật để thử cảnh báo/Turnstile, nên hai đường tích hợp ngoài nhà cần chủ máy kiểm sau cấu hình.

## Việc chủ máy cần làm trước mở demo

1. Kiểm các listener cũ nêu trên và router; không mở thêm cổng, không tắt Defender/firewall. Giữ admin ở localhost.
2. Chọn đích backup ngoài máy, giữ khoá offline và `.env` riêng, chạy backup/verify từ bản ngoài máy; áp ACL bằng script đã xem. Kiểm cả trường hợp mất khoá hoặc chưa đồng bộ.
3. Điền Telegram nếu muốn; điền Turnstile đúng hostname, cấu hình Cloudflare Free/rate limits/Bot Fight Mode theo dashboard; chỉ đánh dấu đạt sau khi kiểm thật.
4. Tự cài và chạy Task Scheduler, bật Docker Desktop cùng đăng nhập; thử đăng nhập lại và giám sát một ngày. Giữ hướng dẫn D3 và sổ tay sự cố cạnh máy.
5. Tự tắt chế độ ngủ khi cắm sạc; MyASUS giới hạn pin 80%; để máy thoáng; Windows Update ngoài giờ cao điểm. D3 không thay đổi các cài đặt này.
6. Hoàn tất kiểm thoại/pha gộp và chơi thử 1–2 giờ trên PC + điện thoại trước khi bật `DEMO_PUBLIC`/tunnel. D3 không tự bật chúng.
