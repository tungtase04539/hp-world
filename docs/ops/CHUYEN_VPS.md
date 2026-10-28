# Chuyển máy chủ Phố Cảng sang VPS Linux

Ngày 29/10/2026. Đây là hướng dẫn để chủ dự án/Claude vận hành sau khi có VPS; việc soạn kit không thực hiện các lệnh bên dưới trên hạ tầng thật. Website Cloudflare và Supabase giữ nguyên. Chuyển đúng project `phocang-prod`, bốn service `game`, `auth-worker`, `storage-worker`, `cloudflared`; không dùng Compose thử có DB/portal.

## 1. Máy cần thuê và sức chứa

Khuyến nghị Singapore, Ubuntu 24.04 LTS, 4 vCPU, 8 GB RAM, NVMe ít nhất 80 GB; SSH key và console cứu hộ của nhà cung cấp. Chọn CPU có hiệu năng một nhân tốt. Để đủ chỗ cho hai ảnh rollback và backup mã hóa, theo dõi dung lượng thực tế; Storage 10 GiB nhân 14 bản đã vượt 80 GB. Tăng dung lượng hoặc giảm `--keep` sau khi tính dung lượng, không đợi đầy đĩa.

Số đo thật `C:/Users/Admin/hp-world-work/phaseD/rel/loadtest-run/summary.json`: 100 CCU, `gameCpu=36.6` (% một nhân), `gameRam=159.1` MiB; tick p99 khoảng 7,29 ms. Trường CPU của tiến trình đo tải là một phép đo khác, không lấy làm CPU game. Lượt 200 CCU có event-loop p99 tối đa 163,58 ms và acceptance FAIL. Game xử lý chính đơn luồng: bốn vCPU không tự nhân bốn sức chứa. Giữ `CAPACITY=100` và hàng chờ; chưa có chứng nhận tải trên VPS mới.

Override `server/ops/linux/compose.linux.yml` dành cho 4 vCPU/8 GB:

| Service | CPU tối đa | RAM tối đa | Ghi chú |
|---|---:|---:|---|
| game | 1,5 | 2 GiB | Node heap hiện 1536 MiB, chừa native/buffer |
| auth-worker | 0,5 | 256 MiB | pool nền 1 |
| storage-worker | 0,5 | 256 MiB | pool nền 1 |
| cloudflared | 0,5 | 256 MiB | UID1000, token 0600 |

Còn khoảng 5 GiB cho OS, page cache, host tooling và đợt backup/build; systemd backup giới hạn 2 GiB cho tiến trình host, các container pg_dump vẫn cần theo dõi riêng. Swap 2 GiB mặc định (cho phép 2–4) dùng chống OOM, không thay RAM để tăng CCU. Build lần đầu thực hiện ngoài giờ chơi.

Supabase ở **ap-south-1 Mumbai**. Giữ session pooler cổng 5432 và TLS `verify-full`/CA hiện có, không tự đổi sang transaction pooler. `DB_POOL_MAX=8` + hai kết nối nền game + hai worker = **12**, dưới pool thực tế 15. Không tăng pool vì VPS nhiều nhân/RAM. Khi đo readiness có thể thêm một kết nối; game staging song song có thể khiến tổng hai máy vượt pool15: giữ cửa sổ này ngắn, theo dõi chờ pool/latency, dừng staging nếu nghẽn. Trước chuyển đo RTT Singapore–Mumbai, p95 API/DB flush/outbox, event-loop và CPU steal trên VPS; số đo localhost cũ không chứng minh độ trễ liên vùng. Không nâng capacity trước đo tải bằng workload thật.

## 2. Chuẩn bị trước ngày cắt (30–60 phút)

1. Chốt một SHA đầy đủ đã duyệt, ghi SHA game đang chạy trên máy nhà và image ID/`release-state.json` riêng. Nếu phần mềm mới khác máy nhà, nghiệm thu tương thích schema trước; nên tách nâng phiên bản khỏi chuyển host. Gộp commit VPS kit vào bản `tonghop` bàn giao; `prod-up.sh` bắt SHA khớp tip `tonghop` **cục bộ**, không fetch/pull hay đoán nhánh.
2. Tạo SSH key trên máy quản trị nếu chưa có, đăng ký **public key** khi thuê VPS. Giữ private key trên máy quản trị. Kiểm fingerprint host qua console nhà cung cấp trước scp/ssh. Không bật password login để tiện chép tệp.
3. Giữ máy nhà, Docker, ảnh cũ và bí mật nguyên vẹn ít nhất 48 giờ. Chuẩn bị sẵn lệnh quay lui ở mục 7, không xóa container/volume và không rotate tunnel/signing/VAPID keys.
4. Tạo backup game + private Storage hiện tại theo quy trình production Windows. Backup schema game không chứa Auth, Storage metadata, credentials hay toàn bộ Supabase. Kiểm khả năng Supabase PITR/backup của gói đang thuê; chuẩn bị Auth UUID ở đích diễn tập. Giữ thêm bản backup mã hóa trên thiết bị khác, khóa ở vị trí riêng. `/var/backups/phocang` trên VPS chỉ là bản cục bộ, không được coi là offsite.

## 3. Bootstrap VPS (10–20 phút)

VPS chuyên dụng cần user `deploy` **UID1000** vì image game dùng UID1000. Nếu nhà cung cấp tạo `ubuntu` UID1000, dùng console để chuẩn bị ánh xạ tài khoản trước; bootstrap sẽ từ chối chiếm UID của tài khoản khác. Tệp SSH public key cung cấp phải là public key, không phải private key. Bootstrap giữ session SSH đang mở; sau cấu hình luôn mở session thứ hai bằng key dưới tên deploy rồi mới đóng session đầu.

Chép `server/ops/linux/bootstrap-ubuntu.sh` và public key tới VPS bằng scp. Trên VPS, từ session quản trị có sudo:

```bash
bash bootstrap-ubuntu.sh --dry-run
sudo bash bootstrap-ubuntu.sh --execute --deploy-key /tmp/deploy.pub --swap-gb 2
```

Bootstrap mặc định chỉ in kế hoạch. Khi execute: cài sudo, fail2ban, unattended security updates (không tự reboot), khóa root/password/keyboard-interactive SSH, timezone `Asia/Ho_Chi_Minh`, swap; Docker Engine + compose/buildx plugin từ kho Docker chính thức. Node24 host lấy binary chính thức, kiểm SHA256, không chạy script tải từ mạng. Tạo `/srv/phocang/{images,releases,ops-alerts}`, `/etc/phocang`, `/var/backups/phocang`, chủ deploy, mode0700. Docker daemon log `json-file` tối đa 10m ×3; Compose đã giới hạn log tương tự.

Bootstrap **reset UFW trên VPS chuyên dụng**, chỉ cho phép cổng SSH hiện tại qua TCP (IPv4/IPv6 do UFW quản lý). Không mở 80/443, 9100/9101 hay DB. Tunnel kết nối **ra ngoài**; firewall nhà cung cấp cũng chỉ mở SSH inbound. Để outbound DNS/HTTPS/Cloudflare Tunnel (7844 TCP/UDP)/Supabase hoạt động. Docker không publish cổng nên không có quy tắc port-forward vượt UFW. Lần chạy lại giữ key đã có, kiểm key cung cấp hiện diện; không thu nhỏ swap đang dùng hay chép đè bí mật. `deploy` có sudo không mật khẩu và thuộc nhóm Docker: bảo vệ SSH key như quyền quản trị máy.

Kiểm sau bootstrap: login deploy bằng key, `sudo -n true`, `sudo sshd -t`, `sudo sshd -T`, `sudo ufw status`, `systemctl is-active fail2ban docker`, `docker compose version`, `node --version`, `timedatectl`, `swapon --show`. Kiểm password/root thực sự bị chặn, kể cả cấu hình Match/cloud-init từ nhà cung cấp. Các kiểm này phải chạy trên VPS thật.

## 4. Chép mã, ảnh và bí mật (10–25 phút)

Không chép `.env` vào checkout. Có thể tạo Git bundle từ `tonghop` đã gộp kit ở máy quản trị, scp bundle, rồi clone offline vào `/srv/phocang/repo`; giữ ref `tonghop` đúng SHA đã chốt. Ví dụ PowerShell trên máy nhà (đặt địa chỉ VPS vào `$vpsHost`, không phải bí mật):

```powershell
$vpsHost = 'DIA_CHI_VPS'
git bundle create "$env:TEMP/phocang.bundle" tonghop
scp "$env:TEMP/phocang.bundle" "deploy@${vpsHost}:/srv/phocang/phocang.bundle"
```

Trên VPS dưới user deploy:

```bash
git clone --branch tonghop /srv/phocang/phocang.bundle /srv/phocang/repo
cd /srv/phocang/repo
npm ci --prefix server --ignore-scripts --no-audit --no-fund
```

Nếu VPS chưa có runtime image, prod-up build từ `git archive` của SHA, không dùng tệp bẩn/untracked. Có thể thay bằng `docker image save --output <tep-tar> hpworld-game:prod-<SHA>` trên máy nhà rồi scp vào `/srv/phocang/images`; lên bằng `--image-tar /srv/phocang/images/<tep-tar>`. Chỉ nhận ảnh cùng kiến trúc VPS (amd64/arm64); tải ảnh khác kiến trúc sẽ không chạy. Script kiểm revision label; health tiếp tục so `HPMP_BUILD`. Tệp tar có checksum bàn giao riêng qua kênh tin cậy.

Danh sách tệp private cần chuyển (chỉ tên, không có giá trị):

| Nguồn Windows | Đích `/etc/phocang/` | Biến dùng |
|---|---|---|
| `C:/Users/Admin/.hp-prod/runtime.env` | `runtime.env` | `HP_RUNTIME_ENV` |
| `.supabase/phocang_game_role.txt` | `phocang_game_role.txt` | `HP_GAME_DB_FILE`, `DB_ROLE_URL_FILE` |
| `.supabase/phocang_db_url.txt` | `phocang_db_url.txt` | `DB_ADMIN_URL_FILE`, `BACKUP_DB_URL_FILE` (chỉ host) |
| `.supabase/prod-ca-2021.crt` | `prod-ca-2021.crt` | `HP_DB_CA_FILE`, `DB_CA_FILE` |
| `.supabase/phocang.json` | `phocang.json` | `HP_SUPABASE_CONFIG_FILE`, `SUPABASE_CONFIG_FILE` |
| `.supabase/phocang_service_role.txt` | `phocang_service_role.txt` | `HP_STORAGE_KEY_FILE`, `SUPABASE_SERVICE_ROLE_FILE` |
| `.supabase/phocang_backup_key.bin` | `phocang_backup_key.bin` | `BACKUP_KEY_FILE` (32 byte, ngoài thư mục backup) |
| `.hp-world/platform-vapid.json` | `platform-vapid.json` | `HP_VAPID_KEY_FILE` |
| `.cloudflare/realtime.json` | `realtime.json` | `HP_VOICE_KEY_FILE` |
| `.cloudflare/tunnel_token.txt` | `tunnel_token.txt` | `HP_TUNNEL_TOKEN_FILE` |

Các đường dẫn rút gọn trong bảng đều bắt đầu ở `C:/Users/Admin/`. Không chép Cloudflare API/OAuth credential quản trị: connector chỉ cần token cùng tunnel. Tunnel hiện **remote-managed phocang-game**, UUID `08558516-4edf-40e2-92ad-848085071008`; token hiện tại mang credential đúng tunnel. Giữ remote ingress `http://game:9100`, hostname play/status và DNS hiện có. **Không tạo tunnel, đổi DNS hay rotate token**. Nếu sau này chuyển sang local-managed, cần JSON credentials đúng UUID và config tương ứng; đó không phải cấu hình production đang dùng ở đây.

Ví dụ chép một tệp bằng PowerShell, lặp đúng từng nguồn trong bảng; không `Get-Content`, không đưa giá trị vào tham số/log/chat:

```powershell
scp 'C:/Users/Admin/.hp-prod/runtime.env' "deploy@${vpsHost}:/etc/phocang/runtime.env"
scp 'C:/Users/Admin/.cloudflare/tunnel_token.txt' "deploy@${vpsHost}:/etc/phocang/tunnel_token.txt"
```

Trên VPS đặt từng tệp trên thành mode0600/chủ deploy. Không dùng wildcard vào repo. Ví dụ `chmod 600 /etc/phocang/runtime.env /etc/phocang/tunnel_token.txt`, làm tương tự tám tệp còn lại. Mọi runtime key phải giữ nguyên: `JWT_PRIVATE_KEY`, `JWT_KID`, `TICKET_HMAC_KEY`, `ADMIN_TOKEN`, `DB_PASSWORD`, `RECOVERY_PEPPER`, và `TURNSTILE_SECRET` hiện có. Không sinh lại các key để vượt lỗi kiểm tra. Các biến policy giữ nguyên: `CAPACITY=100`, `INVITE_REQUIRED=false`, `DB_POOL_MAX=8`, `DB_MIGRATE=false`, hai `ALLOWED_ORIGINS` đã duyệt, `PUBLIC_WS_URL`, `PUBLIC_HTTP_URL`, voice bật/local test tắt. Runtime không nhận URL DB quản trị/khoá backup.

Sinh **compose.env mới chỉ có đường dẫn Linux**, không chép compose.env Windows và không `source` runtime.env:

```bash
node server/ops/linux/config.mjs prepare /etc/phocang /srv/phocang/repo
node server/ops/linux/config.mjs check /etc/phocang /srv/phocang/repo
```

`prepare` từ chối ghi đè. Nếu cần sửa đường dẫn, sao lưu file riêng rồi chuẩn bị lại; kit chuẩn dùng đúng các đường dẫn cố định. Secret file0600 do deploy UID1000 sở hữu được game và tunnel UID1000 đọc qua bind mount read-only. Worker chỉ nhận bộ secret hẹp; URL quản trị/backup key không mount vào container game/worker/tunnel.

Named volume `phocang-prod_gamedata` giữ bộ lọc chat tùy chỉnh/run marker, không phải Supabase DB. Trước cắt, xuất volume từ máy nhà bằng container tar đọc-only, mã hóa và kiểm hash; chép archive riêng, nạp vào volume Linux với owner UID1000 khi game dừng. Có thể dùng `backup-set.mjs seal/open` và `BACKUP_KEY_FILE` (đường dẫn file, không phải giá trị) để mã hóa luồng tar. Giữ journal cũ tại máy nhà để điều tra; spool mới ở `/srv/phocang/ops-alerts`. Không chép mù ACL/ổ đĩa Windows sang Linux. Chỉ cắt sau khi đối chiếu bộ lọc tùy chỉnh cần giữ.

## 5. Chạy song song kiểm nội bộ (5–10 phút)

Các lệnh vận hành mặc định và `--dry-run` **chỉ in kế hoạch**, không kiểm mạng, build hoặc gọi Docker. Đây là điểm chặt hơn dry-run PowerShell cũ. `--execute-production` bắt buộc kèm SHA40hex; vẫn tôn trọng `HPW_NO_DEPLOY`/`HPW_NO_PROD`. Không bỏ hai cờ cấm trong phiên tác tử bị cấm deploy.

```bash
cd /srv/phocang/repo
sha=$(git rev-parse tonghop)
bash server/ops/linux/prod-up.sh --dry-run --release-sha "$sha" --private-only
bash server/ops/linux/prod-up.sh --execute-production --release-sha "$sha" --private-only
bash server/ops/linux/prod-status.sh --execute-production --release-sha "$sha" --private-only
```

Up: lock → đúng tip tonghop → snapshot/build hoặc load/label → Compose policy + secret check network-none → migration preview read-only → backup mã hóa DB/Storage/local gamedata, verify → lưu ảnh/build trước → stop tunnel trước rồi workers/game → forward migrations → up game/workers `--wait` → healthcheck + đúng build + SELECT verifyMigrations. `--private-only` dừng trước bật tunnel. Có thể dùng `--image-tar` ở cả lượt chuẩn bị và lượt cắt để tiết kiệm build.

Máy nhà vẫn phục vụ người chơi. **Không bật hai connector của cùng tunnel tới hai game độc lập**: Cloudflare có thể phân phối session qua cả hai. Private health của VPS không chứng minh public traffic đã chuyển. Không thử người chơi online vào VPS qua tunnel chung lúc này. Các worker/idempotent cleanup có thể chạy đồng thời ngắn; theo dõi pool15 như mục 1.

Nếu health của bản mới hỏng, up tự stop ingress rồi phục hồi ảnh ID/build trước, kiểm schema tiến/health, và chỉ mở lại tunnel nếu trước đó đã chạy. Không đảo SQL hay restore DB tự động. Lần cài đầu chưa có ảnh cũ thì giữ ingress tắt và báo lỗi. Tương thích `uiTheme` dùng cleanup của bản PowerShell mới; cleanup lỗi không ngăn phục hồi ảnh. Nếu rollback ảnh không qua schema, không cố mở tunnel.

## 6. Cắt máy nhà, mở VPS (dự trù 5–20 phút; phụ thuộc backup)

1. Thông báo bảo trì ngắn, ghi CCU và bảo đảm có backup verify gần nhất. Giữ hai cửa sổ quản trị nhà/VPS. Chưa cài watchdog/timer trên VPS ở bước staging.
2. Trên nhà chạy bộ `C:/Users/Admin/hp-world-work/phaseD/rel/prod_down.ps1 -ExecuteProduction` theo quy trình hiện tại: tunnel trước, workers/game sau. Kiểm connector nhà đã dừng. Không tắt Docker Desktop, xóa container/volume hoặc thay keys. Chốt export gamedata nếu có thay đổi trong thời gian staging.
3. Trên VPS chạy lại up **bỏ `--private-only`**, cùng SHA. Backup/build có thể tốn thời gian: chuẩn bị sẵn ảnh tar và dùng `--image-tar` để không build lại. Chờ private health, rồi public health đúng SHA. Không đổi DNS; connector VPS đăng nhập cùng tunnel cũ.
4. Kiểm thực tế hai người thấy nhau qua WebSocket; Supabase giữ tài khoản/tiến độ; admin/metrics ngoài Internet trả404. Đo status/health qua đúng hostname. Nếu không đạt trong cửa sổ bảo trì, dùng mục7.

Sau chuyển ổn định, cài lịch dưới tên deploy (script dùng sudo cho unit files):

```bash
bash server/ops/linux/install-timers.sh --dry-run
bash server/ops/linux/install-timers.sh --execute-production --release-sha "$sha"
systemctl list-timers phocang-backup.timer phocang-watchdog.timer
bash server/ops/linux/backup.sh --execute-production --release-sha "$sha" --keep 14
```

Backup chạy 03:15 giờ Việt Nam, có `Persistent=true` để chạy bù sau downtime. Watchdog chạy mỗi phút ngoài game, giữ outage state qua lần chạy, ghi journal admin qua bind mount read-only vào game, kiểm game/tunnel/disk/tuổi backup/last_error. Game đã có collector DB/outbox/quota dùng health-alerts/operational-alerts; watchdog không gửi email/Telegram. `prod-down` gỡ monitor.enabled để không tạo báo động do tắt có chủ đích; up public thành công bật lại. Backup timer vẫn hoạt động khi game đã stop, miễn container còn giữ để xác minh SHA.

Compose kế thừa `restart: unless-stopped` cho cả bốn service; Docker service enable lúc boot. Container đang chạy sẽ tự lên lại sau reboot. Container đã chủ động stop bằng prod-down vẫn giữ trạng thái dừng; chỉ up lại khi muốn mở. Reboot VPS thật và diễn tập SSH/firewall/timer trước nghiệm thu cuối, trong cửa sổ bảo trì.

## 7. Quay về máy nhà trong 5 phút

Giới hạn 5 phút là mục tiêu thao tác với container/ảnh Windows **đã giữ sẵn**, không phải số đo đã chứng nhận. Không dùng prod_up Windows để rebuild/migrate trong tình huống này. Nếu đã thay schema không tương thích ảnh nhà, kế hoạch 5 phút không còn hợp lệ: phải xử lý tương thích trước cắt.

1. **0–1 phút:** trên VPS `bash server/ops/linux/prod-down.sh --execute-production --release-sha "$sha"`; kiểm cloudflared đã stop. Nếu thiếu private config, down vẫn dùng label project/service và SHA container; không cần đọc secrets. Nếu SSH mất, dùng console nhà cung cấp tắt VPS để chắc connector và game đã ngừng.
2. **1–3 phút:** trên PowerShell nhà, khởi động lại **container đã có**, dùng release state đã lưu. Lệnh dưới không build, không provision, không restore DB:

```powershell
. 'C:/Users/Admin/hp-world-work/phaseD/rel/prod_common.ps1'
try {
  Open-ProdContext 'C:/Users/Admin/hp-world-work/phaseD/golive-prep' $true
  $saved = Get-Content -Raw 'C:/Users/Admin/.hp-prod/release-state.json' | ConvertFrom-Json
  Set-ReleaseImage $saved.image $saved.releaseSha
  Invoke-ProdCompose @('start','--wait','--wait-timeout','120','game','auth-worker','storage-worker')
  Wait-PrivateHealth
  Invoke-ProdCompose @('start','cloudflared')
  Wait-PublicHealth $saved.releaseSha
} finally { Close-ProdContext }
```

3. **3–5 phút:** public `/healthz` đúng SHA nhà, `/status` qua status.phocang.app, hai client vào cùng game, wallet/tiến độ reload giữ nguyên. Vì DB vẫn Supabase, không cần chép DB ngược. Không restore snapshot cũ chỉ để đổi host: làm vậy mất tiến độ vừa chơi trên VPS. Chỉ một nơi được chạy game/tunnel sau quay lui; giữ VPS đóng để điều tra.

## 8. Backup và khôi phục dữ liệu

`backup.sh --dry-run` in kế hoạch. Execute cần SHA khớp container hiện cài. Giữ N **bộ hoàn chỉnh**, mặc định14: game custom pg_dump AES256GCM (`HPDB1`), Storage byte và manifest mã hóa (`HPIM1`), local volume tar mã hóa (`HPFS1`, nếu volume đã tồn tại), manifest SHA256. Publish bằng rename sau khi kiểm toàn vẹn; không prune khi dump/verify thất bại, giữ `.partial` để điều tra. Backup local volume khi game đang chạy là ảnh chụp phụ trợ bằng tar, không phải filesystem snapshot nguyên tử. DB dùng pg_dump snapshot giao dịch; Storage và DB không phải một snapshot phân tán cùng thời điểm. Giữ `last_error.txt` khi thất bại; độc lập với game.

Diễn tập mặc định của restore cần một PostgreSQL17 **local dùng bỏ**, Auth UUID cần có sẵn, URL đích ở tệp riêng; không nhận URL trên command line. Ví dụ chỉ chạy khi đích nháp đã được chuẩn bị:

```bash
RESTORE_DISPOSABLE=yes bash server/ops/linux/restore.sh --execute-production \
  --release-sha "$sha" --backup-set /var/backups/phocang/set-YYYYMMDDTHHMMSSmmmZ \
  --target-db-file /etc/phocang/disposable_db_url.txt
```

Script kiểm toàn bộ manifest/GCM và Storage **trước SQL**, backup dữ liệu hiện tại, rồi dùng runner D14 (chỉ local disposable) restore DB trong transaction; đọc được tar phụ trợ. Không tạo DB/container nháp tự động, không thay live gamedata lúc diễn tập.

Khi **thực sự cần thay dữ liệu schema game production** (mất tiến độ sau thời điểm backup), dùng cờ riêng:

```bash
bash server/ops/linux/restore.sh --dry-run --restore-production-data
bash server/ops/linux/restore.sh --execute-production --release-sha "$sha" \
  --restore-production-data --backup-set /var/backups/phocang/set-YYYYMMDDTHHMMSSmmmZ
```

Sau verify + backup trước restore, script dừng tunnel/workers/game, dùng pg_restore `--schema=game --clean --if-exists --single-transaction --exit-on-error`, TLS/CA như backup, rồi runner D14 phục hồi RLS/grants/migrations; private health trước mở lại tunnel (chỉ mở nếu trước restore đang chạy). Bất kỳ lỗi nào giữ ingress đóng. Không tạo/xóa Supabase project hay Auth users. Các đối tượng/schema ngoài snapshot gây lỗi dependency sẽ làm transaction thất bại, không tự DROP CASCADE để vượt lỗi. Với archive phiên bản cũ phải kiểm checksum/schema ở đích nháp trước. Restore helper hiện giải mã archive DB vào RAM như runner D14; DB lớn cần dư RAM hoặc dùng Supabase PITR.

Restore production này giữ local gamedata và **chỉ verify** Storage bytes. Để phục hồi mất bucket, dựng bucket/project rỗng và dùng `supabase-storage-backup.mjs restore` với `RESTORE_STORAGE_TO_EMPTY=yes` sau khi khôi phục Auth/metadata tương ứng theo Supabase; không trộn snapshot cũ vào bucket đang dùng. Nạp local tar vào volume dừng riêng nếu cần, kiểm quyền UID1000. Các bước provider/Auth/Storage phải diễn tập trên đích rỗng trước khi coi là phục hồi toàn hệ thống. Khóa backup và runtime cần sao lưu riêng an toàn; chúng không nằm trong bộ backup.

## 9. Checklist nghiệm thu sau chuyển (10–15 phút + theo dõi 24 giờ)

- [ ] SSH key deploy hoạt động; root/password bị chặn, UFW chỉ SSH, không Docker published ports.
- [ ] Bốn service đúng project; game/hai worker healthy, build đúng SHA; private SELECT migrations đạt, public health/status đúng hostname.
- [ ] Chỉ connector VPS phục vụ tunnel phocang-game, DNS/remote ingress không thay; máy nhà stop và giữ phương án quay lui.
- [ ] Hai người cùng phòng/WS, chat, wallet/receipt reload, Anonymous/linking và voice SFU/TURN thực tế; admin/metrics không public.
- [ ] gamedata/bộ lọc chat cần giữ đã đối chiếu; signing/pepper/VAPID/Realtime/Turnstile keys giữ nguyên.
- [ ] Pool không vượt15, DB latency/outbox ổn, CPU một nhân/steal/event-loop/RSS không tăng bất thường; capacity vẫn100.
- [ ] Backup thực chạy/verify thành công, một restore drill PG17/Auth fixture đạt, bản mã hóa offsite riêng và khóa riêng còn đọc được.
- [ ] Hai systemd timer có next/last run, watchdog ghi được journal khi game chết; intentional down không tạo outage giả. Nhật ký chỉ chứa trạng thái, không raw credentials.
- [ ] Reboot thật khôi phục container/timer; dừng có chủ đích không tự bật ingress. Cảnh báo disk <20% hoặc <5 GiB và backup >26 giờ hoạt động.
- [ ] Theo dõi24giờ và một lượt backup đêm; chỉ sau48giờ ổn định mới cân nhắc dọn host nhà. Mục tiêu quay lui5phút được đo bằng diễn tập thật, không suy ra từ test stub.

Tổng dự trù 60–120 phút gồm chuẩn bị/chép/build/kiểm; dành 5–20 phút gián đoạn cho lượt up sau cắt vì script vẫn backup đầy đủ. Đo thời gian backup trong staging để đặt cửa sổ thực tế; dữ liệu lớn có thể lâu hơn. Mục tiêu quay lui về container nhà đã giữ sẵn là5phút, cần đo riêng bằng diễn tập.
