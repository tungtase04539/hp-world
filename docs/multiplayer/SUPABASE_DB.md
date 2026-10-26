# D14 — dữ liệu game trên Supabase, 25/10/2026

Nhánh `d-db`, từ `tonghop`. Đã triển khai nền lưu trữ và áp migration vào dự án Phố Cảng được giao, giữ Mumbai. Không push/phát hành, không đụng `bot-ai-demo`. Chưa hoàn tất nghiệm thu toàn D14: còn kiểm GPU/1.200 bot, giao diện mua đồ D10, Google D9 và đo VPS thật.

## D14b — kết quả sửa sau soát, 25/10/2026

Phần này thay mô tả D14 lịch sử bên dưới khi có khác biệt. Migration **145/146** đã áp trên phocang; giữ nguyên checksum 075/141–144. Mọi function game được ghim `pg_catalog, game, pg_temp`; thu hồi TEMPORARY khỏi PUBLIC/hp_game. Test chủ động cấp TEMP tạm, tạo bảng accounts/storage_deletions giả và trigger theo dõi role, kích hoạt DML game: trigger giả không chạy, cache/outbox thật vẫn đúng. Cuối test luôn thu hồi TEMP. Supabase thật đã đạt cả kiểm này và anon/authenticated không SELECT/INSERT/UPDATE/DELETE được dữ liệu game.

Mật khẩu hp_game đã xoay bằng `supabase-provision.mjs --rotate-password`: tính SCRAM-SHA-256 phía máy, SQL chỉ nhận verifier; ghi tệp `.next` với ACL Admin rồi rename nguyên tử, gọi `extensions.pg_stat_statements_reset()` thành công. Provision bình thường không đổi mật khẩu/salt. Đã xác minh verifier khớp tệp và đăng nhập pooler bằng mật khẩu mới. Có khoảng trễ cache Supavisor sau xoay; [hướng dẫn Supabase](https://supabase.com/kb/troubleshooting/supavisor-error-password-authentication-failed-after-password-rotation) khuyên reconnect, tránh xoay liên tục. Game vẫn dừng trong bảo trì này.

**Pool chọn theo đo:** PostgreSQL max_connections=60, nhưng Supavisor session **pool_size=15**; mở pool20 đã gặp EMAXCONNSESSION. Chưa có management token để nâng giới hạn này. Mặc định **12 foreground + 2 nền = 14**; trần DB_POOL_MAX=24, role CONNECTION LIMIT=26 (24+2). C2/chủ dự án phải nâng Supavisor pool size lên ít nhất26 trước dùng mức20–24; còn34 slot PostgreSQL cho dịch vụ/admin/backup nhưng vẫn cần kiểm số kết nối dịch vụ thật. Không chạy hai simulator.

Pool nền riêng phục vụ reconcile Auth và dọn ảnh; persist/chat vẫn tuần tự trên pool chính. Health chỉ báo liveness, không ping DB; dùng metrics lỗi/latency và log để quan sát DB. Lifetime30 phút; mỗi kết nối mới đọc lại URL/CA, tệp mất/ghi dở giữ cấu hình hợp lệ cuối. URL chỉ nhận query `application_name`, loại host/hostaddr/SSL/options. Statement timeout15s chỉ áp game; admin/public không bị giới hạn này. Flush game2s, public/home30s. Quest snapshot gộp7 SELECT thành1; ví gộp idempotency/balance/INSERT bằng CTE; economy_daily gom bù job_wage/gross/cost thành **một statement cuối transaction**, sắp khóa ổn định. Sửa truyền JSON route/eventIds rõ ràng cho driver pg. Tiền vẫn khóa account trước đọc snapshot và ACK sau commit.

**Auth:** người cũ không tiêu guestIp dành cho tạo mới; đăng nhập có giới hạn riêng. Cache `/user`5s theo SHA256 token, tối đa2.000 entries. Refresh bỏ cache, yêu cầu token Auth cùng UUID, hạn refresh game1 ngày; recovery game cũng yêu cầu Auth. LEFT JOIN characters giúp tombstone trả403. Reconcile banned chỉ kick ADMIN, không xóa chat như deleted.

Xóa game ghi `auth_deletions` không FK trong transaction tombstone. Worker quản trị `node server/scripts/supabase-auth-deletions.mjs` gọi Auth DELETE **sau mọi cleanup game**, retry bền đến thành công/404 rồi ack. Chạy riêng mỗi phút với DB_URL_FILE hp_game, DB_CA_FILE, SUPABASE_CONFIG_FILE, SUPABASE_SERVICE_ROLE_FILE; theo dõi tuổi hàng/attempts và cảnh báo nếu còn sau5 phút. Probe thật đã kiểm game erase → outbox → worker xóa Auth/cascade → ack. Chưa bật lịch trên VPS chưa tồn tại. Game dùng S3 không cần giữ service_role chỉ để xóa Auth; khóa này ở worker riêng. Đây là xóa eventual qua hàng đợi bền khi Auth lỗi.

**Bot:** không bypass Auth hoặc chèn auth.users giả trên Supabase. Staging NODE_ENV!=production dùng Auth test users chuẩn bị sẵn. Tệp `--creds` ngoài repo dạng `{ "0": { "supabaseAccessToken": "..." } }`, có thể có refreshToken game; bot giữ token khi ghi lại creds. Guest/refresh gửi loadTest=true; production trả403 cả hai, staging thiếu token vẫn401. Token hết hạn phải cấp lại qua Auth trên staging. Chưa tạo1.200 Auth users/chạy tải1.200 trên Mumbai trong lượt đo vừa phải này.

**Storage/backup:** chỉ bật khi DB_SCHEMA=game hoặc STORAGE_DRIVER=supabase. Quota10GiB/10.000 file tính pending/ready **và blob còn trong deletion outbox**; reservation dưới advisory lock, cảnh báo80% dung lượng hoặc số file. Metadata cũ chưa biết byte tính bảo thủ8MiB/file. Backup từ chối key nằm trong đích offsite sau realpath; dump ghi `.partial`, rename sau tag GCM. Khóa offline phải giữ ngoài đích backup; chưa có thông tin nơi giữ bản offline.

**S3 riêng (chưa có tệp khóa, chưa kiểm dịch vụ S3 thật):**

1. Chủ dự án vào dashboard đúng phocang → Storage → Settings/S3 Configuration → bật S3 Connection, tạo Access Key theo [S3 Authentication](https://supabase.com/docs/guides/storage/s3/authentication). Secret chỉ hiện một lần, lưu ngay vào tệp riêng.
2. Lưu tệp ACL Admin `C:/Users/Admin/.supabase/phocang_storage_s3.json` với `endpoint`, `region`, `accessKeyId`, `secretAccessKey`. Endpoint HTTPS, không đưa khóa vào repo/chat/log.
3. Chạy công cụ admin `supabase-storage-provision.mjs` để tạo/kiểm bucket game-private trước; runtime S3 không tạo/đổi bucket. Backup/provision/worker Auth riêng vẫn dùng khóa admin ngoài game.
4. Windows runtime tự nhận tệp trên; VPS đặt HP_STORAGE_KEY_FILE trỏ tệp S3, HP_STORAGE_S3_FILE_IN_CONTAINER=/run/secrets/storage_key. Game ký SigV4 PUT/DELETE/GET60s bằng khóa S3, không cần service_role. Chưa có S3 thì giữ REST hiện tại. Kiểm upload/xem/xóa staging trước cắt chuyển.

**VPS:** Compose ghim TRUST_PROXY=cloudflare, TUNNEL_TOKEN rỗng và init=true cho cả game/tunnel. Script shell kiểm các mục này và compose config --quiet trước build/up. Không cần Node host cho bước kiểm này; worker/backup vẫn cần Node24 hoặc container quản trị riêng. Bucket provisioning chỉ dùng `supabase-storage-provision.mjs`; probe E2E dùng `supabase-check.mjs --i-stopped-the-game` lúc đã dừng game, không dùng để cấp bucket trên game đang chạy.

### Việc C2 phải giữ khi gộp D9/D11

- **d-platform `090_platform.sql`:** party.leader_id, party_invite.from_id/to_id đang NO ACTION. Trước lần đầu áp090, đổi ON DELETE CASCADE hoặc SET NULL với cột nullable và xử lý nghiệp vụ. CASCADE leader sẽ xóa party; nếu muốn giữ party thì chuyển leader trước. Guard rollback và nêu đủ tên bảng/constraint còn sai.
- Nếu090 đã áp ở môi trường khác, không sửa checksum: dừng game, admin sửa constraint trong transaction trước runner (guard chạy cả đầu runner), rồi ghi migration tiến tới mới của nhánh tích hợp. Không bỏ guard.
- **D9 erase:** bỏ `supabaseIdentity.erase` ở đầu; cleanup demoConsent/chat/friends/second pass/kick trước. Dùng outbox D14 hoặc identity erase cuối cùng; không upsert demo_consent sau Auth cascade. Kiểm xóa leader/người gửi/nhận invite, có consent, offline chat RAM và lặp yêu cầu.
- Giữ Auth UUID từ D9 và kết hợp guest/refresh/recovery để vẫn có quota tạo riêng, deleted403, refresh xác minh Auth và hạn ngắn. Kiểm checksum080–099/140–146; provisioning khi game đã dừng. Nâng Supavisor pool trước tải1.200.

Ví dụ sửa FK khi chọn CASCADE, dùng tên constraint mặc định (đối chiếu lỗi guard trước khi chạy). Nếu090 chưa áp, sửa các REFERENCES ngay trong nhánh d-platform; nếu đã áp, chạy sửa admin khi game dừng và ghi nhận migration tiến tới của C2:

```sql
BEGIN;
ALTER TABLE game.party DROP CONSTRAINT party_leader_id_fkey,
  ADD CONSTRAINT party_leader_id_fkey FOREIGN KEY(leader_id) REFERENCES game.accounts(id) ON DELETE CASCADE;
ALTER TABLE game.party_invite DROP CONSTRAINT party_invite_from_id_fkey,
  ADD CONSTRAINT party_invite_from_id_fkey FOREIGN KEY(from_id) REFERENCES game.accounts(id) ON DELETE CASCADE;
ALTER TABLE game.party_invite DROP CONSTRAINT party_invite_to_id_fkey,
  ADD CONSTRAINT party_invite_to_id_fkey FOREIGN KEY(to_id) REFERENCES game.accounts(id) ON DELETE CASCADE;
COMMIT;
```

### Đo thật D14b

12 mẫu mỗi thao tác, ms p50/p95: SELECT **99,0/103,7**; ví **511,8/557,8**; claim nhiệm vụ **713,6/717,3**; hoàn thành việc qua jobs3.finish với proof staging **2.045,5/2.698,4**; đăng nhập lại HTTP gồm Auth/cache **410,7/832,8**. Batch40 SELECT gồm mở thêm kết nối: pool4 **1.586,7ms**, pool12 **1.134,4ms**; không coi đây là kết quả1.200CCU. Chi tiết/log ở phaseD/d14b-live-metrics.json và d14b-live-e2e.json. Chưa kiểm SIGKILL sau commit; chưa xác nhận crash guarantee tiền/đồ bằng thí nghiệm này. Không chạy browser/GPU.

Kiểm cuối: **682 bài, 678 đạt, 3 skip, chỉ SO-9 được miễn**, 368,1s, PGlite mặc định. Chạy cùng tập `test/*.test.js` của npm test bằng `node --test --test-concurrency=4 "test/*.test.js"`; log `phaseD/d14b-tests-final.log`. PostgreSQL17 riêng trên cổng9788: schema/security regression **2/2**, gồm FK guard, URL host override/rotation ghi dở, rollback tiền/XP/hợp đồng khi aggregate cuối lỗi, quota tính blob chờ xóa; `d14b-security-local.log`. Bộ mới Auth/Storage/SCRAM/S3/Compose **10/10**, `d14b-auth-local.log`; production từ chối cả guest và refresh bot, Auth bị từ chối không tiêu token refresh game. Compose config --quiet, shell syntax và node --check đạt. Supabase thật: 164 REST bị chặn, GraphQL không lộ game, SQL anon/authenticated không CRUD, temp escalation thất bại, Auth outbox worker xóa thật; cleanup **0 accounts/ảnh/hai outbox**, hp_game TEMP=false (`d14b-live-cleanup.json`). Không còn simulator thử đang chạy. Còn cho C2: gộp FK/D9, nâng managed pool, lập lịch worker/backup và kiểm tải1.200; S3 thật chờ khóa chủ dự án tạo.

## Kiến trúc

Mô phỏng/cache ở RAM; dữ liệu game hiện có ở PostgreSQL schema `game`. Sửa bộ lọc quản trị ở `server_documents`, không phụ thuộc ổ đĩa nhà. Ảnh ở Storage riêng tư; `private_images` giữ chủ sở hữu và trạng thái upload, `storage_deletions` là hàng đợi xóa chịu restart. Các bảng hội/xe/đồ/thư của nhánh khác được bảo vệ khi C2 gộp, không giả định tính năng đó đã có trong nhánh này.

Runner dùng advisory lock cả lúc tạo sổ migration và từng migration, giữ checksum/idempotence. Sau mỗi migration, trong cùng transaction: REVOKE schema/bảng/sequence/function khỏi PUBLIC, anon, authenticated; ENABLE + FORCE RLS mọi bảng; chỉ policy `server_only TO hp_game`; ghim search_path function; bỏ bảng game khỏi publication Realtime. Có default privileges. Lỗi bước bảo vệ làm rollback migration. Không thêm game vào exposed schemas. Các function nghiệp vụ mới muốn gọi trực tiếp phải được cấp EXECUTE rõ ràng; trigger không cần quyền client.

Runtime chỉ nhận role `hp_game`, không superuser/CREATEDB/CREATEROLE/REPLICATION/BYPASSRLS/thành viên role khác, không sở hữu schema/bảng. Role được CRUD dữ liệu và sequence, chỉ SELECT sổ migration. Runtime từ chối DDL/migration; công cụ admin chạy riêng. Trigger cache/bằng chứng/xóa ảnh có SECURITY DEFINER và search_path cố định, không cấp EXECUTE cho client. Không dùng postgres/service_role cho truy vấn game thường; service_role chỉ dùng Storage HTTP trong runtime.

Session pooler 5432, Node TLS xác minh CA và hostname. Không có rejectUnauthorized:false. Tham số SSL/options trong URL bị loại để không ghi đè cấu hình an toàn. Mỗi kết nối mới đọc URL/CA từ tệp gốc, lifetime 1.800s (30 minutes); timeout kết nối 10s, statement 15s. Khi đổi endpoint phải dừng game cũ, sửa tệp rồi khởi động lại, tránh ghi hai DB trong lúc xoay pool. Log giấu toàn bộ URL, kể cả mật khẩu query string.

Role URL riêng ở `C:/Users/Admin/.supabase/phocang_game_role.txt`, ACL chỉ Admin đã kiểm. Khóa backup `phocang_backup_key.bin` cũng ACL Admin. Không có khóa trong repo/báo cáo. Admin URL chỉ cấp cho provisioning/migration/transfer, không mount vào runtime/VPS.

## Auth và xóa dữ liệu

Khi DB_SCHEMA=game, `/v1/auth/guest` cần trường `supabaseAccessToken`. Server gọi Auth `/user`, lấy UUID đã xác minh, không nhận UUID tự khai. `accounts.id` là `auth.users.id`, FK ON DELETE CASCADE. Đăng nhập lại/liên kết Google tại Supabase giữ cùng UUID nên không sinh tài khoản game khác. Kiểm tuổi/tên/mã mời vẫn áp dụng khi tạo nhân vật; tài khoản cấm/xóa không được vào lại.

C2/D9 cần nối token vào trường trên và thống nhất refresh/Google mới. Nhánh này giữ API/token game cũ để tương thích; chưa thay giao diện bằng mã D9 chưa gộp. Chưa kiểm Google liên kết thật.

Xóa Auth kéo theo dữ liệu game. Migration 143 giữ báo cáo đang mở (target_id thành NULL) và chat được dẫn làm bằng chứng; xóa báo cáo đã đóng về người bị xóa; gỡ danh tính người gửi trong báo cáo về người khác. Đây là legal hold hiện có của repo. Trigger cache được ghim search_path và SECURITY DEFINER để thao tác từ role Auth không lỗi. Xóa qua quản trị game vẫn giữ tombstone và xóa metadata ảnh vào hàng đợi. Runtime đối soát UUID của các phiên theo lô mỗi 2s ngoài tick để kick tài khoản đã bị xóa/cấm ở DB; lỗi DB không được coi là bằng chứng tài khoản đã bị xóa.

Metadata pending được commit trước upload. Upload/xóa tài khoản tuần tự bằng khóa account/ảnh; sập để lại pending hoặc deletion job. Pending quá 1 phút được dọn, blob được xóa sau 60s bởi worker mỗi 5s, retry khi Storage lỗi. URL ký chỉ 60s, không ký metadata đã xóa. Không cam kết xóa blob tức thì khi Storage mất kết nối.

## Cấu hình và migration

Cài dependencies bằng `npm ci` trong server. Ví dụ PowerShell chỉ chứa đường dẫn:

```powershell
$env:DB_ADMIN_URL_FILE='C:/Users/Admin/.supabase/phocang_db_url.txt'
$env:DB_ROLE_URL_FILE='C:/Users/Admin/.supabase/phocang_game_role.txt'
$env:DB_CA_FILE='C:/Users/Admin/.supabase/prod-ca-2021.crt'
node server/scripts/supabase-provision.mjs
```

Tạo role bằng mật khẩu ngẫu nhiên và tệp ACL Admin; chạy lại không đổi password/SCRAM salt. Đổi password mỗi lần có thể khiến cache xác thực Supavisor tạm không khớp. Xoay role trong cửa sổ bảo trì, cập nhật DB/tệp riêng nguyên tử, xác nhận pooler trước khi mở game. CA theo [Supabase SSL](https://supabase.com/docs/guides/platform/ssl-enforcement), đã tải CA công khai qua HTTPS Supabase Downloads.

D14 dành riêng dải 140–144 để giảm va chạm migration các nhánh D khi C2 gộp. Trước commit đầu tiên, năm migration mới từng mang số 082–086 đã được đổi số trong sổ DB thử Phố Cảng (không có người chơi), SQL/checksum giữ nguyên; không thay migration đã phát hành hay di chuyển dữ liệu. Trạng thái mới current=144.

Runtime cần các biến sau, bên cạnh bí mật game hiện có:

```text
DB_DRIVER=pg
DB_SCHEMA=game
DB_MIGRATE=false
DB_POOL_MAX=12
DB_URL_FILE=/private/game_db_url
DB_CA_FILE=/private/db_ca.crt
SUPABASE_CONFIG_FILE=/private/supabase.json
SUPABASE_SERVICE_ROLE_FILE=/private/storage_key
SUPABASE_PRIVATE_BUCKET=game-private
```

supabase.json là tệp URL/anonKey gốc; Storage key đọc lại mỗi request. Giữ nguyên JWT/ticket/recovery/admin secrets khi chuyển máy. Công cụ `supabase-storage-provision.mjs` chỉ tạo/kiểm bucket private; nếu bucket đã public sẽ từ chối. Probe `supabase-check.mjs --i-stopped-the-game` chỉ chạy khi game đã dừng. Không đưa admin DB URL vào runtime.

## Ghi gom và số đo

Không thêm query đồng bộ vào tick. Vị trí/playtime gom JSON recordset mỗi 2s, flush lúc ngắt kết nối/shutdown. Tiền/đồ giữ transaction, khóa account và idempotency key; chỉ ACK sau commit, không write-behind. Metrics db_query_ms bao gồm cả `.one`, persist_flush_ms đo ghi gom.

Mạng khỏe: cửa sổ mất vị trí/playtime thường ~2s + thời gian flush (~0,6s ở RTT 100ms), không phải trần tuyệt đối. DB lỗi/backlog có thể dài hơn; queue RAM mất khi tiến trình sập. Tiền/đồ đã commit: mất 0 do sập riêng game server. Không suy rộng thành RPO 0 khi mất DB hay khôi phục backup ngày. Kết quả commit không rõ cần retry cùng idempotency key.

Lượt cuối thật: SELECT 12 mẫu p50 102,1 / p95 102,8ms; BEGIN/SELECT/COMMIT 12 mẫu p50 301,7 / p95 307,4ms. Ba sự kiện ví (cấp/trừ/lặp trừ) tổng 2.460ms. Có join/HELLO/WORLD/READY thật trước commit ví và tắt/bật server. Lượt trước: SELECT 101,3/102,3ms, transaction 305,5/308,4ms. Không coi các số này là p95 mua đồ qua giao diện. Kết quả cuối: `phaseD/d14-live-final.json`, exit 0. DB thật PostgreSQL 17.11, max_connections=60; fixture account/metadata ảnh/outbox sau dọn đều bằng 0.

## Chuyển dữ liệu cũ

Đã kiểm cấu hình gốc server: driver PGlite, không DB_URL, không có thư mục PGlite tại server gốc; không thấy container Postgres game đang chạy. Chưa xác định dữ liệu người chơi thật cần nhập. Không mở DB bot-ai-demo.

`supabase-transfer.mjs`: SOURCE_DB_URL_FILE chỉ nhận PostgreSQL cục bộ là bản sao đã restore; TARGET_DB_URL_FILE là admin URL; DB_CA_FILE cho đích xa. Dừng game cũ/mới và áp migration tương ứng trên bản sao trước. Giải quyết UUID Auth trước: legacy thiếu auth.users tương ứng bị FK từ chối, không tự tạo danh tính Google giả hay bỏ FK.

Mặc định nhập trong transaction rồi rollback; `--commit` mới ghi. Sắp thứ tự FK, self-reference INSERT cả tập; đích phải trống (ops_settings seed phải khớp); tạm tắt user trigger trong transaction để giữ projection counters, FK vẫn hoạt động; kiểm count/hash nội dung không phụ thuộc thứ tự trước/sau nhập, bật lại trigger; sequence chỉ cập nhật khi commit. Không nhập sổ migration nguồn. Không hỗ trợ gộp vào game đang có người chơi. Đã diễn tập dry-run/commit trên hai DB cục bộ: 37 bảng, mẫu account/character, count/hash đạt; không nhập mẫu vào Supabase.

## Storage và backup

Đầu vào ảnh ≤2MiB, PNG/JPEG/WebP, không ảnh động, giới hạn pixel; xoay/resize ≤1920, bỏ metadata, mã hóa lại PNG ≤8MiB. Bucket private, admin ký 60s. Dịch vụ privateImages cho nhánh hồ sơ/ảnh hội dùng lại, chưa tạo giao diện thay D10/D11.

Supabase Pro có [backup ngày giữ 7 ngày](https://supabase.com/docs/guides/platform/backups); DB backup không chứa byte ảnh Storage. Công cụ:

- supabase-backup-key.mjs sinh khóa 32 byte ngoài repo, ACL Admin Windows, không in khóa.
- supabase-backup.mjs dump FILE dùng pg_dump custom/Postgres17 Docker, AES-256-GCM; BACKUP_DB_URL_FILE là role đọc game, BACKUP_KEY_FILE/DB_CA_FILE ở ngoài repo. Có enable-row-security để không cần postgres/service_role. Không ghi dump rõ ra đĩa.
- supabase-storage-backup.mjs dump DIRECTORY mã hóa từng ảnh và manifest SHA256; verify xác thực/so hash; restore chỉ nhận bucket đích trống và RESTORE_STORAGE_TO_EMPTY=yes.

ops/supabase-backup.sh chạy cả hai, bắt BACKUP_OFFSITE_DIR là mount riêng đang có; thư mục cùng ổ máy không đủ. Cron gợi ý 19:15 UTC (02:15 VN). Chưa bật lịch thật vì thiếu đích ngoài máy/D3. Giữ khóa giải mã riêng với artifact, áp retention ở đích; script không tự xóa backup.

Khôi phục: dừng game/tunnel; kiểm backup/khóa; ưu tiên Supabase Pro restore Auth/schema nền cùng thời điểm. Thử pg_dump trên PostgreSQL17 dùng một lần, tạo roles/auth.users tương thích và đúng UUID Auth trước (dump game không thay backup Auth). BACKUP_DB_URL_FILE trỏ DB cục bộ, RESTORE_DISPOSABLE=yes, chạy restore FILE. Script từ chối restore DB xa. Kiểm migration/count/hash/ví/đồ; verify rồi restore byte ảnh vào bucket private trống; kiểm kỹ rồi mới chuyển endpoint/mở game. Chuyển dự án phải khôi phục Auth đúng UUID và cấu hình mới trước.

Đã dump/restore mã hóa cục bộ, gồm FK auth.users; đã diễn tập ảnh tại bucket tạm riêng: dump → verify → xóa ảnh thử → restore → byte khớp; bucket tạm đã xóa. Khóa giải mã sai làm DB restore và image verify bị từ chối, DB cục bộ không đổi. Chưa phải khôi phục sự cố production hay kiểm snapshot ngày do Supabase cung cấp.

## VPS và cắt chuyển

docker-compose.supabase.yml chỉ game/cloudflared, không DB/cổng publish; read-only, cap_drop ALL, no-new-privileges, giới hạn RAM/PID/log, /data tmpfs. ops/vps-supabase.sh kiểm tệp rồi build/up. Đã lint Compose, chưa thuê/chạy VPS.

Cài Docker Engine + Compose. Đặt bí mật ngoài checkout, UID1000 đọc tệp runtime, UID65532 đọc tunnel token, không cho user khác đọc. Khai báo HP_RUNTIME_ENV, HP_GAME_DB_FILE, HP_DB_CA_FILE, HP_SUPABASE_CONFIG_FILE, HP_STORAGE_KEY_FILE, HP_TUNNEL_TOKEN_FILE và HP_VAPID_KEY_FILE; chạy script từ gốc repo. HP_VAPID_KEY_FILE là đường dẫn tuyệt đối tới JSON privateKey/publicKey đã tạo một lần bằng loadVapid() trong server/src/api/platform_push.js; giữ nguyên khóa nếu đã có subscriptions. Compose mount tệp chỉ đọc vào /run/secrets/platform_vapid.json và ép HP_PLATFORM_VAPID_FILE tới đó, không dùng home tạm của container. UID1000 phải đọc được; backup khóa riêng và không ghi đè khi cập nhật. Thiếu tệp làm dry-run thất bại. Named tunnel trỏ http://game:9100; admin không route public, quản trị bằng đường riêng/docker exec. Không token trong command line, không mount Docker socket/admin DB URL. Không mở cổng game/DB.

Cắt chuyển: đóng tiếp nhận mới; shutdown máy nhà có flush, đợi dừng hẳn, kiểm DB; đưa cùng bí mật ký token/cấu hình lên VPS qua kênh bảo mật; bật đúng một game/tunnel, kiểm đăng nhập/ví/đồ rồi chuyển ingress. Rollback cũng dừng VPS trước khi bật nhà. Cùng Supabase thì không chép lại dữ liệu. Không chạy hai simulator đồng thời: chưa có distributed leader lock.

| Nơi game chạy | VN → game | Game → DB Mumbai | Chi phí tham khảo |
|---|---|---|---|
| Nhà VN | Mạng/đường hầm hiện tại | Đo ~102ms/query | Máy hiện có |
| Singapore, đề xuất | Ước lượng được giao 30–40ms | Ước lượng ~60ms | Lightsail Linux 2vCPU/4GB/80GB: $24/tháng, 4TB transfer |
| Mumbai | Ước lượng ~100ms+ | Ước lượng cùng vùng 1–3ms | Cùng gói $24/tháng, Mumbai 2TB transfer |

Giá từ [AWS Lightsail](https://aws.amazon.com/lightsail/pricing/) và [bundle docs](https://docs.aws.amazon.com/lightsail/latest/userguide/amazon-lightsail-bundles.html), chưa thuế/vượt băng thông/backup. CPU shared/burst cần đo tải thật trước chọn máy 1.200 CCU. Không coi ước lượng VPS là số đo. Singapore ưu tiên cảm giác điều khiển; giữ DB Mumbai theo chủ dự án. Chưa có VPS/quyền SSH nên chưa đo hai nơi.

## Kiểm chứng và phần còn thiếu

- PostgreSQL17 schema game: role tối thiểu, FORCE RLS, client không CRUD, migration bảng tương lai sửa policy vô tình, runtime không DDL/sửa migrations/tắt RLS; Auth cascade từ role không quyền game, giữ báo cáo mở, xóa ảnh qua outbox: đạt.
- Supabase thật: 160 lượt REST GET/POST trên 40 bảng với anon/JWT bị chặn; GraphQL introspection/truy vấn accounts không trả dữ liệu; game không trong publication. Quan sát subscription Realtime mỗi bên 3s không có ghi trong khoảng đó, không coi đây là kiểm đầy đủ Broadcast/Presence; SQL/RLS/publication là lớp quyết định.
- CAPTCHA công khai giữ nguyên. Probe tạo link xác thực qua Admin API, không gửi email, để có JWT user thử; xóa user qua API và kiểm cascade. Không tạo/đăng nhập tài khoản nhà cung cấp.
- HTTP token Supabase → UUID game → join/HELLO/WORLD/READY thật → cấp/trừ/lặp idempotency → stop/start game và mở lại pool vẫn balance75/2 dòng ledger; ảnh HTTP có metadata sở hữu, Auth delete đưa vào outbox và dọn blob; ảnh private đọc bằng signed URL, public bị chặn. Chưa gọi là E2E trình duyệt mua đồ D10/SIGKILL sau mua.
- npm test cuối với TEST_DB_URL trên PostgreSQL17/max_connections=60: 672 bài, **669 đạt, 2 skip, chỉ SO-9 được miễn**, 546,8s (`phaseD/d14-tests-pg-verified.log`). Hai skip là bộ schema game cần D14_TEST_DB_URL (đã chạy riêng 2/2 trên container mới cùng cấu hình) và Siteverify HTTPS tùy chọn. Bộ riêng gồm Auth cascade/outbox và dải migration mới 140–144, container đã dọn. Các lượt trước đã phát hiện và sửa DATE bị lùi ngày ở driver pg, cache danh sách chặn chưa nạp xong sau thêm bạn, và assertion che URL cũ. Nhóm DM/bạn bè/chặn chạy lại 29/29; DB/telemetry 16/16 trên cả PG và PGlite; core 8/8. npm run test:pg ban đầu 60/61, chỉ SO-9.
- Diag và tick 1.200 bot với DB xa chưa chạy: cả hai slot GPU do tác vụ khác giữ. Không cướp khóa/tắt Chrome nhánh khác. Chưa có đích ngoài máy để bật lịch backup; chưa có VPS để đo thật.
- C2 cần gộp D9/D1/D10/D11, provisioning lại để tự bảo vệ bảng mới; hoàn thiện Google/đồ/hội/thư E2E, đo từng event đủ mẫu và 1.200 bot, diag full/lite, drill Supabase snapshot và bật backup ngoài máy với D3.

OV5 voice: HP_VOICE_KEY_FILE points to the private Cloudflare Realtime JSON (owner machine: C:/Users/Admin/.cloudflare/realtime.json). Compose mounts it read-only at /run/secrets/hp_voice_realtime.json and pins HP_VOICE_CREDENTIALS to that path. Dry-run rejects missing/unreadable files before Docker. Do not print the file; live SFU/TURN/audio checks happen before opening.
