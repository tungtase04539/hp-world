# Checklist mở thử / phát hành 26/10

**CHƯA ĐƯỢC PHÁT HÀNH.** Chỉ chuẩn bị; không lệnh nào trong tài liệu này đã deploy. C2-A/B/C đang not-ready. Bản này ghim `efb633de4e7e4df3cd3efeebdf63db8a42b2b205`, chưa chứa sửa C2 ở nhánh khác. Claude phải tích hợp kết quả C2 rồi dựng/kiểm lại commit cuối, không phát hành bản cũ vì thấy smoke xanh.

## 1. Chốt điều kiện trước khi chạy

Chủ dự án quyết: cho mở thử solo hay online; thời điểm; chủ thể vận hành/liên hệ/chính sách; điều kiện tuổi thống nhất; quyền tài sản còn thiếu trong C2-C. Claude đối chiếu C2-A/B/C/C2-P cuối và ghi SHA được duyệt. Không coi chuẩn bị lệnh là duyệt các cổng này.

Điểm chặn cụ thể: build online từ HEAD bị guard chặn 10 chữ Google trong `js/demo_content_online.js`. Không tự mở rộng danh sách duyệt. Manifest hiện chỉ có haiphong3d, chưa có Worker phocang/tên miền. `--project` của deploy_pages chỉ đặt tên Worker, **không chọn canonical hoặc chế độ online**. Dùng cấu hình/bản dựng riêng đã kiểm trong `smoke/build.json`. Bản phocang dựng được ở lượt này là **solo dự phòng**, chưa phải online.

## 2. Chủ dự án thao tác Dashboard (không giao mật khẩu)

- Cloudflare: xác nhận Worker thật của phocang.app (tên `phocang` trong cấu hình chuẩn bị chỉ là đề xuất), quyền tài khoản, DNS/Custom Domain và chứng chỉ. Giữ workers.dev haiphong3d đúng địa chỉ manifest. Nếu đổi tên Worker phải dựng cấu hình đúng tên trước khi chạy. Đăng nhập Wrangler một lần nếu cần: `npx --yes wrangler@4 login` (chủ dự án tự thực hiện).
- Supabase đúng project: Auth → bật **Anonymous sign-ins**, **Allow manual linking**, Google provider; Site URL/redirect allowlist chứa URL game thực tế. Turnstile sitekey/domain/secret phải khớp; không đưa secret vào frontend. Tự thử anonymous → link Google → vào lại cùng UUID/nhân vật trên thiết bị thứ hai. Mock cục bộ không chứng nhận bước này.
- Database/Pooler: hiện session pool size 15, game 12 foreground + 2 nền =14. Giữ `DB_POOL_MAX=12`; không nâng 20–24 trước khi chủ dự án tăng Supavisor session pool ít nhất26 và kiểm tổng kết nối dịch vụ (PG max60). Không chạy hai simulator.
- Cloudflare Tunnel: xác nhận hostname game thật, origin `http://game:9100` trên mạng Compose, WebSocket hoạt động; token nằm trong tệp bí mật, không dán lệnh/tài liệu. `ALLOWED_ORIGINS` trong runtime env chỉ gồm origins đã xác minh, gồm https://phocang.app khi được mở. Không dùng Quick Tunnel, không publish port DB/admin.

## 3. Chuẩn bị VPS, sao lưu và kiểm DB trước khi mở

Lệnh Bash dưới đây chạy tại checkout phát hành trên VPS, **sau** khi chủ dự án đặt tệp `/etc/hpworld/release.env` với các đường dẫn tuyệt đối: `HP_RUNTIME_ENV`, `HP_GAME_DB_FILE`, `HP_DB_CA_FILE`, `HP_SUPABASE_CONFIG_FILE`, `HP_STORAGE_KEY_FILE`, `HP_TUNNEL_TOKEN_FILE`; cùng `DB_ADMIN_URL_FILE`, `DB_ROLE_URL_FILE`, `DB_CA_FILE`, `BACKUP_DB_URL_FILE`, `BACKUP_KEY_FILE`, `BACKUP_OFFSITE_DIR`, `SUPABASE_CONFIG_FILE`, `SUPABASE_SERVICE_ROLE_FILE`. Không commit tệp này. Backup key32byte nằm tách kho backup; offsite phải là mount thật. Admin URL không vào container game. Node24, Docker/Compose và đủ dung lượng là điều kiện tiên quyết.

```bash
set -euo pipefail
set -a
source /etc/hpworld/release.env
set +a
export DB_POOL_MAX=12
export REL_SHA=efb633de4e7e4df3cd3efeebdf63db8a42b2b205
test "$(git rev-parse HEAD)" = "$REL_SHA"
bash server/ops/vps-supabase.sh --dry-run
docker compose -f server/docker-compose.supabase.yml stop tunnel game
docker image tag hpworld-game:d14 hpworld-game:pre-release-20261026
bash server/ops/supabase-backup.sh
```

Nếu không có image cũ: đây là cài mới, chưa có rollback image; dừng trước cutover và chuẩn bị image ổn định đã kiểm. Giữ tên các archive vừa tạo và hash trong nhật ký riêng, không in nội dung. Kiểm Storage bằng `node server/scripts/supabase-storage-backup.mjs verify "$STORAGE_ARCHIVE"` với `STORAGE_ARCHIVE` là thư mục vừa tạo. DB backup không có chế độ verify riêng: phải restore vào PostgreSQL17 **disposable localhost** bằng URL riêng:

```bash
BACKUP_DB_URL_FILE=/etc/hpworld/disposable-db-url RESTORE_DISPOSABLE=yes \
  node server/scripts/supabase-backup.mjs restore "$DB_ARCHIVE"
node server/scripts/supabase-provision.mjs
DB_URL_FILE="$HP_GAME_DB_FILE" \
  node server/scripts/supabase-check.mjs --i-stopped-the-game
```

`DB_ARCHIVE` trỏ đúng tệp dump.enc vừa tạo. Tạo DB disposable và đường dẫn credential là việc vận hành phải hoàn tất trước; không restore vào production. Provision chạy migration riêng qua admin, bao gồm195 nếu SHA này; không sửa SQL đã áp dụng. `supabase-check` **có ghi fixture/xóa fixture**, không phải read-only: chỉ chạy khi đã dừng game, giữ bằng chứng cleanup và kiểm Anonymous thật (công cụ có nhánh fallback, kết quả chạy xong không tự chứng nhận Anonymous). Kiểm `game` không exposed qua REST/GraphQL/Realtime, anon/authenticated không CRUD, mọi bảng ENABLE+FORCE RLS, role hp_game không superuser/BYPASSRLS/DDL. C2-B còn thiếu drill restore PostgreSQL/VPS thật; chưa qua thì chưa đánh dấu đạt.

## 4. Dựng máy chủ, mở tunnel có kiểm soát

```bash
docker compose -f server/docker-compose.supabase.yml build --build-arg HPMP_BUILD="$REL_SHA" game
docker compose -f server/docker-compose.supabase.yml up -d --wait game
docker compose -f server/docker-compose.supabase.yml exec -T game node /app/server/ops/healthcheck.mjs
docker compose -f server/docker-compose.supabase.yml up -d --wait tunnel
docker compose -f server/docker-compose.supabase.yml ps
```

Chỉ chạy sau lệnh cho mở của chủ dự án. Đọc `/healthz` trên hostname game đã xác minh, so build; không in cấu hình Compose/env. Vì `DEFAULT_SERVER=''`, site online không tự nối máy chủ: link thử online phải có `?server=` chứa hostname game HTTPS/WSS đã duyệt, hoặc cần một thay đổi cấu hình riêng được tích hợp/kiểm lại. Chưa có hostname thật thì **chưa thể có link online cuối chính xác**; không tự đoán game.phocang.app.

## 5. Đưa frontend lên (chỉ sau duyệt)

Đường dẫn/câu lệnh cụ thể cho hai bản dựng cục bộ nằm trong `DEPLOY_COMMANDS.ps1`. Script **chỉ in hướng dẫn theo mặc định**, cần chủ dự án/Claude chủ động chạy các lệnh đã duyệt. Haiphong3d là solo; phocang cũng solo dự phòng. Không dùng lệnh phocang đó để tuyên bố đã mở online. Sau khi sửa guard/cấu hình online trong nhánh tích hợp: dựng lại từ SHA cuối bằng manifest chọn đúng site rồi cập nhật tệp lệnh và smoke; không sửa byte của dist đã kiểm.

Đọc `version.json` ở site thật với cache bust và đối chiếu SHA; kiểm canonical/og:url/og:image qua View Source, privacy/terms đúng solo/online, không lộ thư mục báo cáo/secret. Đăng ký Custom Domain phocang.app là bước Dashboard chủ dự án, chưa được cấu hình Wrangler hiện tại tự tạo.

## 6. Năm phút đầu sau mở

Claude theo dõi log; chủ dự án cùng người thử dùng hai thiết bị thật:

1. Phút0–1: anonymous login/điều khoản/tuổi đúng; vào thế giới, không lỗi JS hoặc 4xx/5xx bất thường.
2. Phút1–2: cùng vị trí/phòng, hai người thấy nhau và thấy di chuyển; không chỉ hai cửa sổ solo.
3. Phút2–3: làm một bước truyện, tải lại/đăng nhập lại; tiến độ/số dư giữ nguyên, không nhận hai lần.
4. Phút3–4: tin nhắn/thoại sau cấp quyền, vào Hội đúng quyền, đúng kênh, chặn/mute hoạt động; từ chối mic vẫn chơi được.
5. Phút4–5: link Google giữ nhân vật; kiểm API, WS, DB pool, log lỗi và hàng đợi xóa. Sai dữ liệu/tiền/quyền hoặc không đăng nhập được: đóng đợt thử và rollback.

Solo chỉ kiểm vào thế giới/tiến độ local/truyện/điện thoại; đánh dấu phần mạng không áp dụng, không báo đã đạt hai người.

## 7. Giám sát và phân công

Claude: mỗi5phút trong30phút đầu kiểm `docker compose -f server/docker-compose.supabase.yml ps`, `logs --since 5m --tail 100 game tunnel` tại máy riêng; tổng hợp lỗi, kết nối/pool, sức khoẻ, feedback và outbox. Không đăng log thô chứa người chơi. Không dùng watchdog/backup Compose DB Windows cho Supabase. Lập cron backup02:15VN bằng `server/ops/supabase-backup.sh`, kiểm exit/archive và diễn tập restore; lịch worker Auth/Storage theo C2-B trước mở, không coi có script là đã chạy lịch. Giữ liên lạc chủ dự án để dừng khi lỗi tăng.

Chủ dự án: tài khoản/secret/Dashboard, quyền nội dung/pháp lý, quyết định mở/dừng, chơi thử hai thiết bị và thông báo người thử. Claude không tự đăng nhập hay tạo tài khoản.

## 8. Lùi bản mục tiêu dưới2phút

Phải chuẩn bị **trước mở**: Cloudflare Worker version ổn định trước đó (từng Worker), image tag cũ, backup đã restore kiểm, tương thích schema tiến với image cũ. Lấy version ID từ `npx --yes wrangler@4 versions list --name haiphong3d` và Worker phocang thật; lưu ID riêng. Không có phiên bản cũ thì chỉ có đóng link, không hứa rollback.

```bash
# VPS: ngắt ingress trước; không đảo migration hay khôi phục DB trực tiếp
docker compose -f server/docker-compose.supabase.yml stop tunnel
docker image tag hpworld-game:pre-release-20261026 hpworld-game:d14
docker compose -f server/docker-compose.supabase.yml up -d --no-build --force-recreate --wait game
docker compose -f server/docker-compose.supabase.yml exec -T game node /app/server/ops/healthcheck.mjs
docker compose -f server/docker-compose.supabase.yml up -d --wait tunnel
```

Frontend: `npx --yes wrangler@4 rollback "$PREVIOUS_WORKER_VERSION" --name "$WORKER_NAME" --yes` với hai giá trị đã chốt từ account thật. Claude chạy sau quyết định rollback; chủ dự án thông báo dừng thử. Nếu image cũ không tương thích schema hoặc health fail, giữ tunnel dừng; không cố mở lại. Không `down -v`, không đảo SQL, không hứa lấy lại tiến độ mới bằng restore backup. Mốc2phút là mục tiêu, **chưa diễn tập đạt**; phải diễn tập ở staging trước khi đóng checklist.
