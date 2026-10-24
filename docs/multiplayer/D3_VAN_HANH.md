# Phố Cảng — vận hành 24/7 an toàn trên máy nhà

Quyết định chủ dự án 24/10/2026: máy nhà, 16+, không trần tài khoản, giữ tiến độ; 500 CCU là cấu hình bảo thủ chờ pha đo tải gộp. **Chưa bật production, chưa tunnel, chưa cài tác vụ/cấu hình Windows trong gói D3.**

## Chủ máy tự cấu hình một lần

Máy cần Node.js 24 và Docker Desktop. Cài phụ thuộc của repo trên máy bằng `npm ci --prefix server --ignore-scripts --no-audit --no-fund` để watchdog có thư viện WebSocket; đây là phụ thuộc trong repo, không cài phần mềm hệ thống.

1. Chép `server/ops/reliable.example.json` thành `C:\PhoCangPrivate\ops.json`. Tạo thư mục riêng này. Chọn `backup.destination` là ổ ngoài hoặc OneDrive riêng **không chia sẻ**, khác nơi chứa khoá. OneDrive là bản local tới khi đồng bộ xong: kiểm biểu tượng đồng bộ trên máy; USB gắn vào vẫn có rủi ro cùng máy/mã độc. Thử nghiệm dùng thư mục mô phỏng, chưa chứng minh bản sao đã ra ngoài máy.
2. Tạo **khoá mới riêng cho backup** bằng lệnh sau (không in khoá):

```powershell
node -e "require('fs').writeFileSync('C:/PhoCangPrivate/backup.key',require('crypto').randomBytes(32).toString('base64'),{flag:'wx'})"
```

Lưu bản khoá thứ hai offline, tách khỏi `.hpb`; mất khoá = mất khả năng restore. AES-256-GCM phát hiện nhầm khoá/sửa dữ liệu. Không dùng mật khẩu đăng nhập Windows làm khoá. Giữ `server/.env` riêng, không đổi pepper.

3. Tuỳ chọn Telegram: chủ máy tạo `C:\PhoCangPrivate\alerts.json` theo mẫu `{"kind":"telegram","token":"CHỦ MÁY TỰ ĐIỀN","chatId":"CHỦ MÁY TỰ ĐIỀN"}`, đặt đường dẫn vào `alertFile`; trống = không gửi. D3 chọn phương án Telegram (không yêu cầu email). Không dùng token tìm thấy trên máy. Token chỉ vào HTTPS; lỗi không in URL/bí mật. Không có kênh ngoài nhà thì mất điện/mạng hoàn toàn không thể gửi cảnh báo từ nhà; chủ máy có thể chọn dịch vụ uptime bên ngoài kiểm `/v1/status`, không cần khoá admin.
4. Sau khi xem, chủ máy tự chạy lệnh ACL này (D3 không tự chạy):

```powershell
& ./server/ops/bao-ve-bi-mat.ps1 -Files @('server/.env','C:/PhoCangPrivate/backup.key','C:/PhoCangPrivate/ops.json','C:/PhoCangPrivate/alerts.json')
```

Bỏ alerts.json khỏi danh sách nếu không dùng. ACL chỉ tài khoản hiện tại (phải là Admin của chủ máy), không thừa kế. Dùng `-Xem` xem trước. Không đặt bí mật trong repo tracked, image hay nội dung log; tệp backup không kèm khoá.

5. Mở bằng `powershell -File server/ops/mo-may-chu.ps1 -KhongTunnel -KhongMoTrang -OpsConfig C:/PhoCangPrivate/ops.json`. `-OpsConfig` tắt dịch vụ backup `.dump` cũ; không dùng lịch `cai-lich.ps1` / backup profile cũ trong demo công khai. Chạy thử ngay `node server/ops/reliable.mjs backup C:/PhoCangPrivate/ops.json` và `verify CONFIG TỆP.hpb`.

## Một lệnh cài tự phục hồi — chỉ chủ máy chạy

**Chủ dự án đã duyệt cung cấp script, chưa thực hiện việc cài lịch trên máy.** Khi sẵn sàng chủ máy tự chạy:

```powershell
powershell -File server/ops/cai-tu-phuc-hoi.ps1 -Config C:/PhoCangPrivate/ops.json
```

Thêm `-Xem` để chỉ xem; `-Go` để gỡ. Tác vụ chạy tài khoản hiện tại, quyền Limited, khi **đăng nhập Windows**, không chạy trước đăng nhập, không lưu mật khẩu, không sửa firewall/Defender. Docker Desktop phải được chủ máy tự bật cùng đăng nhập. Có thể chạy ngay `Start-ScheduledTask -TaskName 'PhoCang - Watchdog D3'`. Không chạy đồng thời watchdog thủ công và tác vụ.

Watchdog: HTTP `/healthz` và PING/PONG WebSocket `/probe`, lỗi liên tiếp 3 lần → `up --no-build` + restart game/portal; Docker `unless-stopped` phục hồi tiến trình chết. Cloudflared tự reconnect; chỉ khi chủ máy đặt `tunnelService: "tunnel"` mới giám sát connector readiness (không tự tạo/bật tunnel). Trước khi tắt có chủ ý: `tat-may-chu.ps1 -OpsConfig CONFIG` xoá enabledFile trước `down`, không tự bật lại. Tác vụ tự thử lại sau một phút nếu Docker chưa sẵn sàng. Không dùng đồng thời named và quick tunnel.

Nhật ký watchdog ở `enabledFile + '.log'` (có thể đổi `logFile` trong JSON), xoay khi vượt 1 MB, giữ một tệp `.1`. Khi gửi Telegram lỗi vẫn ghi nhật ký cục bộ, không ghi URL/token. Lỗi khởi động tác vụ xem thêm `LastTaskResult` trong Task Scheduler.

Ổ đang theo dõi còn dưới 20% sẽ cảnh báo; dưới **5 GiB dự phòng** (`minFreeBytes`, mặc định 5368709120) sẽ dừng game và bỏ dấu giám sát để bảo vệ Windows. Sau khi giải phóng/chuyển dữ liệu và kiểm bản sao lưu, chủ máy tạo lại `enabledFile`, rồi chạy lại tác vụ. Không tự xoá tệp cá nhân hay prune Docker toàn máy.

Khi đã dùng watchdog D3, luôn truyền `-OpsConfig CONFIG` cho lệnh tắt/khóa khẩn cấp; không dùng các `.cmd` cũ thiếu tham số này. `tat-may-chu.ps1` và script cập nhật chờ thao tác watchdog đang chạy kết thúc trước khi dừng, tối đa 5 phút, để tránh tự bật lại trong lúc bảo trì. Khóa khẩn cấp: `powershell -File server/ops/khoa-khan-cap.ps1 -OpsConfig CONFIG` bỏ dấu giám sát rồi ngắt và gỡ tunnel ngay; giữ DB/game trên máy.

Mỗi ngày Việt Nam sao lưu 1 lần khi watchdog chạy (ngay lần đầu trong ngày), lưu ngày thành công để không nhân bản khi tác vụ khởi động lại; lỗi thử lại sau 1 giờ. Giữ **14 bản** hoàn tất, không phải 14 ngày. Mỗi bản phải giải mã + restore schema/data vào Postgres nháp `--network none`, tmpfs, không publish cổng; đọc lại bản đã copy và so SHA256 trước prune. Hạn mức hiện tại dump 512 MB và DB restore nháp 512 MB: vượt sẽ báo lỗi, không giả báo thành công; cần chủ máy nâng ngân sách và kiểm lại khi dữ liệu tăng.

## Chế độ demo công khai và quản trị

`DEMO_PUBLIC` mặc định **false**. Sau các cổng QA và kiểm thử chủ máy, tự đặt `DEMO_PUBLIC=true` (D3 chưa làm). Luồng game hỏi năm sinh, từ chối dưới 16; chỉ lưu band, không lưu năm sinh. Không cần mã mời, không giới hạn tổng số tài khoản. `REGISTER_PER_IP_DAY=10` (IP IPv6 gom /64; dữ liệu hạn mức dùng HMAC theo ngày, xoá ngày cũ). PoW khi chưa có Turnstile: SHA256 17 bit, nonce dùng một lần, ràng IP, hạn 120 giây, tối đa 10.000 nonce, cấp challenge/đăng ký đều bị rate limit.

`TURNSTILE_SECRET`, `TURNSTILE_SITE_KEY`, `TURNSTILE_HOSTNAME` cần khớp site thật. `mo-may-chu.ps1` đọc tệp được cho phép `C:/Users/Admin/.cloudflare/turnstile.json` nếu có (`secret`/`secretKey`, `siteKey`/`site_key`), không in/commit, bỏ qua trong TestMode. Máy chủ chạy trực tiếp cũng đọc tệp này; Docker nhận biến từ compose, không mount thư mục người dùng. Có secret thì bắt buộc Siteverify + kiểm hostname nếu cấu hình, lỗi mạng/token thất bại **không hạ xuống PoW**. Portal chỉ mở thêm lối TLS cố định tới `challenges.cloudflare.com:443`, game vẫn không có route mạng nhà. Tham khảo [Siteverify](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/).

`CAPACITY=500` trên compose; hàng chờ/ticket reservation hiện có giữ sức chứa, không phải trần tài khoản. `WS_PER_IP=64` socket chơi đồng thời (không áp IP nội bộ), ngoài giới hạn tốc độ kết nối/HELLO có sẵn. Chat giữ token bucket + filter + chống lặp hiện có. Trang quản trị localhost → Tổng quan → **Vận hành Phố Cảng**: đóng/mở đăng ký, thông báo, lịch bảo trì (giờ trình duyệt chuyển ISO); lưu DB, phát tin hệ thống trong game, chặn join/đăng ký khi bảo trì; người đang chơi được thông báo, không bị xoá tiến độ.

`/status` công khai: chạy/bảo trì, người online làm tròn chục, thông báo/lịch; `/v1/status` JSON. Không dữ liệu cá nhân, không thông số máy. HTTP có X-Robots-Tag, `/robots.txt` cấm crawl. Noindex không phải xác thực. Khi game/mạng chết trang cùng máy cũng mất; không tuyên bố nó là giám sát độc lập.

Ảnh góp ý `POST /v1/feedback/image` cần Bearer người chơi, 5 ảnh/giờ, PNG/JPEG/WebP thật, tối đa 2 MB/16 triệu pixel, một lần xử lý, decode/re-encode PNG ≤1920px, bỏ EXIF/XMP, từ chối SVG/GIF/ảnh hỏng. Lưu `/data/feedback-images` volume riêng ngoài web, tên ngẫu nhiên; không có route tải công khai. Danh sách qua `GET /feedback-images` cổng admin, cần token quản trị. Decoder sharp ghim lockfile; [giới hạn decode](https://sharp.pixelplumbing.com/api-constructor/). Hạn mức ảnh 10 GB; báo 80%. Tổng game-data + PG có giám sát 10 GB mỗi vòng, chạm ngưỡng dừng game và xoá enabledFile; đây là giới hạn giám sát có độ trễ, **không phải quota vật lý** (DB WAL/log/Docker disk vẫn có thể tăng giữa hai lần kiểm).

## Cloudflare và máy nhà

- Cổng host duy nhất 127.0.0.1; DB không publish; không router port-forward/UPnP, không UDP mic về nhà (mic phải qua Cloudflare Realtime của gói thoại). D3 không cấu hình hay chứng nhận luồng mic.
- Giữ admin và tổng hợp góp ý **localhost** là lựa chọn triển khai D3; ingress tunnel không có đường tới admin. Nếu muốn xem từ xa phải có gói cấu hình riêng dùng Cloudflare Access, policy allow email chủ máy + MFA, deny tất cả còn lại, và kiểm từ máy không đăng nhập; không thêm admin vào tunnel hiện tại.
- Trên Cloudflare Free: giữ DDoS mặc định; bật Bot Fight Mode nếu dashboard hỗ trợ; tạo rate limiting rule cho POST `/v1/auth/guest` (ví dụ 5/10 giây/IP) và rule/API phù hợp quota gói, dùng các giới hạn tại ứng dụng cho đăng nhập/API khi tài khoản Free không đủ rule. Không hứa có nhiều rule miễn phí; kiểm dashboard trước khi mở. [Giới hạn rate limiting theo gói](https://developers.cloudflare.com/waf/rate-limiting-rules/).
- Giới hạn CPU compose game4 + DB2 + portal0.5 + một tunnel0.25 = **6.75**, RAM **3.375 GiB**; restore nháp thêm0.5 CPU/512MiB. Không privileged, cap_drop ALL, no-new-privileges, read-only, volume riêng; log10MB×5/container. Không mount C:/user/docker.sock. Base image ghim digest; game build dùng lockfile và tag local, không sửa image đang chạy bằng pull latest.
- Khuyến nghị chủ máy tự làm: không ngủ khi cắm sạc; MyASUS giới hạn pin80%; để thoáng khe gió; cập nhật Windows ngoài giờ cao điểm. Không tắt Defender/tường lửa, không sửa bảo mật hệ thống bởi D3.

Sự cố/cập nhật/quay lui: [sổ tay một trang](SU_CO_D3.md). Bằng chứng và điểm chưa đạt: `phaseD/AN_TOAN_MAY_CHU.md` ngoài worktree.
