# D8 — phocang.app: chuẩn bị, CHƯA PHÁT HÀNH

Ngày 24/10/2026, nhánh `d-domain`. Không push, không chạy cloudflared/Docker, không gắn domain Worker, không public R2.

## Tài nguyên đã chuẩn bị

| Tài nguyên | ID / cấu hình không bí mật |
|---|---|
| Zone ACTIVE | `d47465703df73d134ebcb72c45a81f47`; NS carla/watson.ns.cloudflare.com |
| Turnstile managed `phocang-demo` | site key `0x4AAAAAAFkBJ10JLuGtx7nJ`; phocang.app, www.phocang.app, localhost |
| Tunnel mới `phocang-game` | `08558516-4edf-40e2-92ad-848085071008`; remotely managed; **0 connector** |
| CNAME play.phocang.app | `b4328418e1543c06637e4cabe4064e62`; proxied → tunnel |
| CNAME status.phocang.app | `55b9b352dc5ec0c9bd4acf18a5d90db0`; proxied → tunnel |
| R2 | `phocang-assets`; r2.dev tắt; chưa có custom domain; chưa upload |
| Rate-limit ruleset | `81d6a8ac05d94a1b9b36ce1386935fbb`; Free: 10 yêu cầu/10 giây/IP, block 10 giây cho đăng ký, refresh, khôi phục và đường dẫn login/register dự phòng |
| Email rule chờ | `bb982d19dac34c4dae258289381d2e5b`; hotro@phocang.app; **disabled**, destination chưa đặt; placeholder drop chỉ tồn tại ở rule tắt |

Khóa Turnstile lưu ngoài repo tại `C:/Users/Admin/.cloudflare/turnstile.json`; ACL kiểm thực tế chỉ `Admin:(F)`, không kế thừa. Token tunnel chỉ ghi thêm `TUNNEL_TOKEN` vào `server/.env` của worktree này, đúng tệp `Read-DotEnv`/Compose đọc; giá trị bí mật khác không được phân tích, in hoặc ghi đè. Không tự sao chép bí mật sang worktree khác.

D3 đã đọc khóa file trên máy chủ native và launcher PowerShell; Docker nhận `TURNSTILE_SECRET`/`TURNSTILE_SITE_KEY` từ launcher. Đã bổ sung Content-Type đúng cho Siteverify. `DEMO_PUBLIC` chưa bật: Turnstile thật chỉ hoạt động khi phát hành theo chế độ demo D3.

Ingress play chỉ `/play`, `/probe`, `/healthz`, `/v1/*` → `http://game:9100`. Host status chỉ `/`, `/status`, `/v1/status`, `/robots.txt` → cùng cổng game; `/` chuyển tới `/status`. Mọi đường khác 404. **Không đưa admin 9101 vào tunnel**. Named tunnel Compose dùng cấu hình từ Cloudflare; cấu hình local cũ vẫn còn để tham khảo. Cổng Windows mặc định 127.0.0.1:9100/9101, không phải địa chỉ origin mà connector Docker phải gọi.

Bốn tunnel có sẵn giữ nguyên: clone-video `45f304a8-a8f6-4fca-ad43-7c6375338803`, image-api `44ca8e9b-6dcc-4c58-8361-9e1bcdd543b5`, openclaw `c9f7c2e2-1d23-4a69-b975-91db47c808c6`, tiktok-tool `1df9ab24-41f7-411b-ba8a-e59492df7401`.

## Bảo mật và việc chủ dự án cần bấm

SSL `strict`, Always Use HTTPS bật. DNS không có A/AAAA; hai CNAME web đều proxied tới tunnel, không lộ IP nhà. MX/TXT của Email Routing không proxied theo thiết kế DNS, không trỏ về máy nhà. Email Routing API hiện báo ready/enabled; rule hotro vẫn tắt, chưa chọn địa chỉ đích. Không sửa địa chỉ đích có sẵn trong tài khoản.

**Bot Fight Mode chưa bật:** GET xác nhận false; PUT chính thức trả HTTP 400/code 10400, kể cả khi gửi cấu hình hiện tại với fight_mode=true. Không xác nhận được nguyên nhân quyền/gói từ lỗi chung này. Chủ dự án vào Cloudflare → phocang.app → Security → Bots → bật Bot Fight Mode; nếu dashboard cũng lỗi, kiểm quyền Bot Management Write hoặc liên hệ Cloudflare. Chạy lại script sau khi quyền được sửa.

**Email — một bước trên dashboard:** Cloudflare → phocang.app → Email → Email Routing, chọn Gmail của chính chủ làm destination cho `hotro`, bấm liên kết xác minh trong Gmail, đổi rule chờ từ drop sang forward và bật rule đó. Không bật placeholder drop.

## Script tái lập

```powershell
node tools/ops/cf_prepare.mjs
node tools/ops/cf_go_live.mjs --dry-run
node tools/ops/cf_r2_sync.mjs --source C:/Users/Admin/hp-world-work/pages/dist --dry-run
# Chỉ upload vào bucket riêng tư khi đã chọn bản dựng sạch:
node tools/ops/cf_r2_sync.mjs --source <dist-da-duyet> --upload
```

Prepare kiểm tồn tại trước khi tạo, giữ DNS xung đột, không thay token khác, không sửa tunnel cũ; từ chối nếu domain game đã phát hành hoặc tunnel game đang kết nối. Lỗi API được ghi mã HTTP/code, không dump response chứa khóa. Bản kiểm kê không bí mật: `tools/ops/cf_prepared.json`.

R2 sync dùng S3 SigV4 từ tệp khóa đã chỉ định, không cần SDK/phụ thuộc mới. Chỉ lấy GLB và âm/ảnh ≥1 MiB đã có trong marker của `build_pages`; GLB chia phần được ghép lại và so SHA-256. Key bất biến `releases/<release-sha>/<path>`, HEAD trước PUT; checksum khác thì từ chối, không xóa object. Upload kèm MIME, metadata SHA-256, Cache-Control immutable 1 năm. Không quét toàn bộ assets-storage/audit (tránh phát tán asset đã loại do bản quyền).

Thiết kế `assets.phocang.app`: custom domain R2, chỉ GET/HEAD qua CORS origin game, cache rule theo `/releases/`, r2.dev vẫn tắt. Script go-live đã có nhánh tùy chọn bật domain/cache/CORS; **chưa chạy**. Trước khi dùng nhánh này phải sửa loader/build sang base URL theo release, bỏ bản asset nặng khỏi Worker, cập nhật service-worker và kiểm CORS/Range/404/full+lite. D8 chỉ chuẩn bị pipeline, chưa chuyển nguồn tải hiện tại. R2 loại giới hạn 25 MiB của Worker, không tự giảm dung lượng tải lần đầu (~118 MB là ước tính cũ).

## Khi chủ dự án nói “phát hành”

1. Hợp nhất code đã duyệt và kiểm bản dựng/provenance mới. Kiểm Bot Fight Mode và backup mã hóa D3, có OpsConfig thật. Thêm hai origin HTTPS phocang.app/www vào ALLOWED_ORIGINS đúng server; không in tệp .env. Nếu DEMO_PUBLIC/TURNSTILE_HOSTNAME đã có giá trị khác, chỉnh đúng hai trường đó trước; script giữ nguyên khi xung đột.
2. Chạy `node tools/ops/cf_go_live.mjs --publish --ops-config <tep-backup-ma-hoa>`; mặc định không có `--publish` chỉ in kế hoạch. Script build HEAD qua cổng kiểm provenance, deploy Worker haiphong3d với ASSETS binding/canonical 308, gắn apex+www, bật cấu hình Turnstile thật trong .env, kiểm HTTPS/HSTS và workers.dev redirect giữ path/query. Không tự khởi động máy chủ. Chưa chạy nhánh publish nên việc cấp chứng chỉ thực tế phải kiểm lại lúc đó; lỗi giữa các bước có thể để lại deploy một phần, cần xem kiểm kê rồi chạy lại.
3. Chỉ thêm `--publish-assets` sau khi hoàn tất và duyệt migration loader/build nêu trên. Với D8 hiện tại, giữ nguồn asset hiện có.
4. Mở máy chủ bằng `server/ops/mo-may-chu.ps1 -OpsConfig <tep-backup-ma-hoa>` sau khi đã kiểm backup. Lúc này mới chạy connector. Kiểm đăng ký thật, status, WebSocket, quota và đường admin bị chặn; cập nhật sites manifest sang URL chuẩn sau kiểm chứng. Dừng khẩn bằng khoa-khan-cap.ps1 nếu cần.

## Bằng chứng kiểm tra

- Prepare chạy lặp lại giữ nguyên widget/tunnel/DNS/bucket/rate-limit, connector vẫn 0, Worker domains vẫn rỗng, R2 chưa public.
- 11/11 test operations + Turnstile live: khóa test chấp nhận và từ chối gọi Siteverify HTTPS thật; không dùng khóa sản xuất trong test.
- 2/2 test Worker canonical/HSTS/fetch một lần và ingress chặn admin/host/path lạ.
- S3 HEAD có chữ ký tới object không tồn tại trả 404 (không phải lỗi xác thực); không upload probe.
- R2 dry-run trên bản dựng có sẵn SHA `816c21937d91f2ca61c3c1a7fcf5600baab302c7`: 14 GLB, 144.191.440 byte gồm full+lite và GLB ghép >25 MiB. Đây là kiểm pipeline trên bản dựng cũ, không phải duyệt phát hành HEAD.
- `cf_go_live --dry-run` chỉ in kế hoạch; không gọi API/ghi cấu hình; không chạy `--publish`.

Tham chiếu chính thức: [Turnstile testing](https://developers.cloudflare.com/turnstile/troubleshooting/testing/), [Free rate limiting](https://developers.cloudflare.com/waf/rate-limiting-rules/), [Bot Management API](https://developers.cloudflare.com/api/resources/bot_management/methods/update/).

## C integration ? 24/10/2026
Email Routing ?? ???c ch? d? ?n b?t: hotro@phocang.app chuy?n ti?p t?i Gmail ?? x?c minh. Prepare nh?n di?n matcher + forward + enabled, gi? nguy?n k? c? ??i t?n lu?t; go-live ch? ki?m tra, kh?ng s?a lu?t email. Kh?ng ch?y prepare/publish trong pha C. Li?n h? hi?n th? tr?n ?i?u kho?n/quy?n ri?ng t?.
