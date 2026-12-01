# Phố Cảng — sổ tay sự cố (1 trang)

Chỉ dùng PowerShell tại thư mục repo. `$cfg = 'C:\PhoCangPrivate\ops.json'` là cấu hình đã tự điền.
**Không `down -v`, không xoá DB, không đổi `RECOVERY_PEPPER` / `DB_PASSWORD`, không mở cổng router.**

| Sự cố | Xử lý ngay | Sau đó |
|---|---|---|
| Game sập/treo | `node server/ops/reliable.mjs probe $cfg`; xem `docker compose -p hpworld -f server/docker-compose.yml ps` | Watchdog thử HTTP + WS mỗi 30 giây, lỗi 3 lần thì dựng lại game/portal; xem log giới hạn 100 dòng. Nếu lặp, xoá enabledFile để ngừng vòng phục hồi, giữ DB. |
| Mất mạng nhà | Kiểm điện/router/ISP trên máy; không port-forward, không tắt firewall | cloudflared tự nối lại; watchdog kiểm readiness và restart connector khi đã chọn `tunnelService`. Trang trạng thái cùng nhà cũng mất mạng; cần giám sát độc lập ngoài nhà để phát hiện được mất điện/mạng. |
| DB lỗi/ổ đầy | Dừng game; KHÔNG xoá volume. Giữ bản sao mới nhất + khoá ở nơi riêng | `node server/ops/reliable.mjs verify $cfg E:\PhoCangBackups\hp-….hpb`; luôn khôi phục vào DB nháp trước. Hỏng ổ → phục hồi sang volume mới rồi mới đổi game sang đó. |
| Spam/DDoS | Trang quản trị localhost: đóng đăng ký, bật bảo trì có thông báo | Giữ Tunnel/Cloudflare, chặn nguồn qua dashboard; chỉnh hạn mức IP nếu cần. Không mở admin ra tunnel; có thể tắt tunnel khi nhà quá tải. Không xoá tài khoản hàng loạt. |
| Cập nhật lỗi | Dừng game, giữ DB và image `hpworld-rollback:NGÀYGIỜ` mà script in ra | Nếu schema tương thích: tag image cũ về image cấu hình rồi `up -d game portal`. Nếu không tương thích: KHÔNG chạy image cũ trên DB mới, khôi phục bản trước cập nhật sang volume MỚI; kiểm rồi chuyển. Tiến độ sau snapshot có thể mất, phải đối soát và báo chủ dự án. |
| Sao lưu/cảnh báo lỗi | Đọc stdout của tác vụ; kiểm ổ đích/khoá/Docker; không gửi tệp bí mật | Chạy `node server/ops/reliable.mjs backup $cfg`; bản mới chỉ hoàn tất sau kiểm giải mã + restore. Lỗi copy/restore không xoá 14 bản cũ. Telegram cần mạng; log cục bộ vẫn là bằng chứng. |

## Cập nhật giữ dữ liệu

1. Trang quản trị → Vận hành → đặt lịch + thông báo, đợi người chơi rời. Xoá enabledFile để watchdog không tranh với thao tác bảo trì.
2. `powershell -File server/ops/cap-nhat-an-toan.ps1 -Config $cfg`: dừng game cho hết ghi, giữ DB, dump → mã hoá → thử restore → chép đích → giữ image cũ → build mới → `up` (migration transaction tự chạy) → kiểm HTTP + WS. Lỗi backup/build/health: dừng ở trạng thái có thể kiểm, không xoá dữ liệu.
3. Mở `/status`, thử đăng nhập/nhân vật trên máy. Tắt bảo trì khi đã kiểm đúng dữ liệu. Nếu enabledFile đã được tạo lại, `Start-ScheduledTask -TaskName 'PhoCang - Watchdog D3'` để tiếp tục giám sát.
4. Khoá mã hoá sao lưu, `server/.env` (đặc biệt pepper/JWT/DB password) phải có bản lưu riêng được bảo vệ. `.hpb` chỉ có DB, không thay thế bản lưu bí mật; giữ khoá ngoài thư mục đồng bộ chứa backup. Không chia sẻ các tệp này.

## Khôi phục thật từ `.hpb`

`verify` chỉ diễn tập, không ghi DB thật. Để phục hồi thật, kỹ thuật viên dùng `decrypt` trong `reliable.mjs` đọc khoá từ tệp, truyền Buffer trực tiếp vào `pg_restore` qua stdin (không tạo dump rõ), vào **container DB mới**. Kiểm bảng/tài khoản/tiến độ, giữ volume cũ; đổi đích DB của game sau khi chủ dự án kiểm. Không dùng `khoi-phuc.ps1` cũ cho `.hpb` (script cũ chỉ nhận `.dump`).
