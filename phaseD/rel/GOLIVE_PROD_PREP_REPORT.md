# GOLIVE-PROD-PREP — 27/10/2026

**Đã chuẩn bị và kiểm khô; chưa mở production.** Không áp migration, ghi dữ liệu Supabase, chạy game/worker production, bật tunnel, deploy frontend, sửa DNS hay push. Không tạo tác tử con. Đã đọc CLAUDE/KNOWLEDGE, RELEASE_CHECKLIST/GOLIVE_PLAN/OPS_DRILL_REPORT/TESTLINK_MP_REPORT, Compose, ops, .env.example và VAN_HANH. Quyết định mới trong giao việc thay các quyết định cũ về invite/capacity/voice/kênh cảnh báo.

## Tệp giao

- `C:/Users/Admin/.hp-prod/compose.env`: đường dẫn các tệp bí mật, quản trị, backup; không nằm trong Git. `runtime.env`: sáu biến bí mật bắt buộc lấy nguyên từ `phaseC/wt/server/.env`, không sinh lại khoá ký/pepper. Supabase lấy từ `.supabase/phocang*` và CA; Realtime/tunnel/Turnstile từ `.cloudflare`; giữ VAPID `.hp-world/platform-vapid.json` hiện có. Parent/config chỉ cấp quyền tài khoản Admin hiện tại, không kế thừa quyền người khác. Không ghi giá trị vào báo cáo/log.
- `.hp-prod/compose.prod.yml`, `.hp-prod/tools/prod-worker.mjs`: bản cấu hình và worker đã chuẩn bị. Runtime chỉ có DB role `hp_game`; URL quản trị và khoá backup không mount vào game/worker. Service-role dùng cho Storage/Auth cleanup, không phải URL quản trị PostgreSQL.
- `C:/Users/Admin/hp-world-work/phaseD/rel/prod_{up,down,rollback,common}.ps1`: bộ lệnh vận hành được yêu cầu; bản nguồn tương ứng ở `golive-prep/phaseD/rel/` để commit/gộp. Bộ kiểm cấu hình ở `server/ops/prod-{config,compose-check,secrets-check}.mjs`; D14 runner được thêm `--dry-run`.
- Log riêng: `.hp-prod/evidence/prod-dry-run-final.log`, `prod-regression.log`; kết quả sạch: `GOLIVE_PROD_PREP_RESULTS.json` cạnh báo cáo.

Compose gồm `game`, `auth-worker`, `storage-worker`, `cloudflared` thuộc profile `tunnel`; không DB cục bộ, không publish cổng host/LAN, admin chỉ nghe loopback **trong container**. Dữ liệu phụ/alert spool giữ trong named volume; Supabase giữ dữ liệu game. `CAPACITY=100`, `INVITE_REQUIRED=false`, voice Cloudflare bật, local voice test tắt; origins đúng hai URL đã duyệt. Pool game8 + background2 + Auth1 + Storage1 =12, chừa chỗ dưới mức session pool15 ghi trong checklist. Storage cleanup của game vẫn chạy5s; worker riêng gọi cùng cơ chế xóa idempotent. Cảnh báo dùng `admin_journal`; Telegram trống. Anti-cheat race flags dùng bảng `game.race_flag` Supabase theo mã hiện có, không có cờ chuyển sang bộ nhớ.

## Kiểm khô đã chạy

| Mục | Kết quả |
|---|---|
| Base | `tonghop` và HEAD lúc bắt đầu: `21e7eef261127c59da31709da9a540cefb217ebc` |
| Biến/tệp/ACL | Đủ16 đường dẫn bắt buộc,6 biến bí mật; khoá Ed25519 hợp lệ, các khoá HMAC/pepper đủ32byte, Admin token đủ độ dài; CA/VAPID/Realtime đầy đủ; Admin-only ACL |
| Supabase thật | TLS xác minh bằng CA; PostgreSQL17.11; transaction **REPEATABLE READ, READ ONLY**. Current195; pending13;0checksum/name conflict; hp_game không superuser/CREATEDB/CREATEROLE/replication/BYPASSRLS/thành viên role;0bảng thiếu ENABLE/FORCE RLS. Chỉ đọc ledger/catalog, không gọi migrate/provision ghi |
| Image | `hpworld-game:prod-21e7eef261127c59da31709da9a540cefb217ebc`; image ID sau kiểm khô cuối: `sha256:c4ee7da9639a65dc8d6831cf7091a965eebb2a55e2f4e0edef93f81bba017c1b`; revision label khớp SHA |
| Nguồn image | `git archive` đúng object Git, chỉ đầu vào server build; không dùng cây bẩn hay `.env`. Chỉ overlay hai tệp runner quản trị vào bản xuất để chạy trên host; Dockerfile loại `server/scripts`, nên không đổi byte runtime image |
| Compose | `config --quiet` + kiểm policy trong bộ nhớ:4dịch vụ,0cổng publish,0URL DB quản trị/khoá backup trong runtime; cloudflared dùng token-file/profile, volume dữ liệu bền |
| Secret/container | Container image thật chạy **network none**, UID1000, read-only/cap-drop: loadConfig và đọc được tệp DB/CA/Supabase/Storage/Realtime/VAPID. UID65532 đọc được token đúng tunnel phocang-game; VAPID private/public khớp cặp. Không khởi động game/tunnel, không gọi Supabase/Cloudflare |
| PG client | `pg_dump --version` trong container network-none:17.11, khớp major DB thật |
| Hồi quy |14/14 D14b + migration preview; gồm PG17 disposable `127.0.0.1:12504` chứng minh INSERT trong READ ONLY bị25006 và ledger không đổi. Container thử `hp-prod-prep-pg17` đã dừng/xóa; không giữ listener12504 |
| Down/rollback | Đã chạy mặc định kiểm khô, không stop/up. PowerShell parse và `git diff --check` đạt. Chưa có state/image production trước: rollback lần cài đầu chưa khả dụng |

13 migration sẽ áp, **chưa áp**:

```text
196_erasure_audit.sql
197_auth_outbox_retry.sql
198_erasure_audit_completion.sql
199_tour_stamps.sql
200_tour_content.sql
201_talent_group_inventory.sql
202_talent_group_inventory_returns.sql
203_talent_group_account_erasure.sql
204_admin_alerts.sql
206_club_headquarters.sql
207_club_tournaments.sql
208_club_lifecycle.sql
209_club_tournament_lifecycle.sql
```

## Lệnh chính xác cho Claude

Chạy từ PowerShell của người vận hành. Phiên tác tử này có `HPW_NO_DEPLOY=1`; các script từ chối bật thật trong phiên đó. Không bỏ cờ trong phiên tác tử. Bộ script không deploy/gắn miền frontend.

```powershell
$repo = 'C:/Users/Admin/hp-world-work/phaseD/golive-prep'
$rel = 'C:/Users/Admin/hp-world-work/phaseD/rel'
$sha = (git -C $repo rev-parse tonghop).Trim()
if ($LASTEXITCODE -ne 0) { throw 'Cannot resolve tonghop' }

# Lặp lại đầy đủ kiểm khô; mặc định không switch cũng là kiểm khô.
powershell -NoProfile -ExecutionPolicy Bypass -File "$rel/prod_up.ps1" -DryRun -ReleaseSha $sha
if ($LASTEXITCODE -ne 0) { throw 'Production preparation failed' }

# CHỈ KHI ĐẾN LƯỢT BẬT THẬT (~18h), ngoài phiên HPW_NO_DEPLOY:
powershell -NoProfile -ExecutionPolicy Bypass -File "$rel/prod_up.ps1" -ExecuteProduction -ReleaseSha $sha
if ($LASTEXITCODE -ne 0) { throw 'Production start failed; inspect state and keep ingress closed' }
```

`prod_up`: kiểm config/Compose và D14 read-only → `pg_dump` schema **game**, AES-256-GCM, hash archive → backup byte Storage riêng và verify mã hoá/hash → lưu image/build cũ nếu có → tắt tunnel rồi workers/game → runner D14 áp migration tiến → dựng image đúng SHA → Compose game/workers, chờ healthy tối đa180s → `/healthz` so build **và SELECT verifyMigrations** → bật cloudflared → chờ `https://play.phocang.app/healthz` đúng build tối đa120s. Lỗi từ bước cutover giữ tunnel tắt. Không dùng `supabase-check.mjs` vì công cụ đó có ghi fixture.

Archive ở `.hp-prod/backups/game-<UTC>.dump.enc` và `storage-<UTC>/`; khoá32byte ở `.supabase/phocang_backup_key.bin` tách thư mục backup. `release-state.json` lưu SHA/image trước, tên/hash backup và trạng thái. Bản xuất source ở `.hp-prod/releases/<SHA>`. Script từ chối SHA không còn là tip `tonghop` lúc bắt đầu; nếu tip thay đổi, chạy lại kiểm khô ở tip mới trước bật.

```powershell
# Đóng Internet trước, sau đó dừng workers/game; giữ container/volume/DB/backup.
powershell -NoProfile -ExecutionPolicy Bypass -File C:/Users/Admin/hp-world-work/phaseD/rel/prod_down.ps1 -ExecuteProduction

# Có image/build production trước trong release-state.json mới rollback được.
# Không đảo migration, không restore DB. Image cũ phải qua schema/health trước mở tunnel.
powershell -NoProfile -ExecutionPolicy Bypass -File C:/Users/Admin/hp-world-work/phaseD/rel/prod_rollback.ps1 -ExecuteProduction
```

Down tìm container bằng label project/service, không phụ thuộc tệp khoá còn đọc được. Không dùng `down -v`. Chưa có image cũ thì dùng down để đóng, không lấy image QA/testlink làm bản ổn định production.

## Năm phút sau khi bật

Chuẩn bị biến lệnh sau khi up thành công:

```powershell
$s = Get-Content -Raw C:/Users/Admin/.hp-prod/release-state.json | ConvertFrom-Json
$env:HPMP_IMAGE = $s.image
$env:HPMP_BUILD = $s.releaseSha
$prodComposeArgs = @('compose','--project-name','phocang-prod','--env-file','C:/Users/Admin/.hp-prod/compose.env','--file','C:/Users/Admin/.hp-prod/compose.prod.yml','--profile','tunnel')
docker @prodComposeArgs ps
docker @prodComposeArgs exec -T game node /app/server/ops/healthcheck.mjs
$h = Invoke-RestMethod 'https://play.phocang.app/healthz' -TimeoutSec 15
if (!$h.ok -or $h.build -ne $s.releaseSha) { throw 'Public health/build mismatch' }
```

1. **0–1 phút:** bốn service running, game/hai worker healthy; public health đúng SHA. `/healthz` ghi `db:not-probed`, vì vậy không thay thế SELECT readiness trong up. Đọc <https://status.phocang.app/status>; xác nhận <https://play.phocang.app/admin> và <https://play.phocang.app/metrics> đều404 bằng `curl.exe -s -o NUL -w '%{http_code}' <URL>`.
2. **1–2 phút:** mở <https://phocang.legendarytvst-d1d.workers.dev/> trên hai thiết bị/hồ sơ khác nhau; khách mới anonymous không bị hỏi invite. Hai người cùng phòng thấy nhau/di chuyển, WS `wss://play.phocang.app/play` thực sự connected. Kiểm `Invoke-RestMethod 'https://phocang.legendarytvst-d1d.workers.dev/version.json'` và so `.sha` với `$s.releaseSha` sau khi Claude đưa đúng frontend lên.
3. **2–3 phút:** preset chat gửi/nhận; nhận một tiến độ/phần thưởng rồi reload, giữ nhân vật/số dư và không nhận lặp. Khi thử Google/manual linking, UUID/nhân vật phải giữ nguyên; không coi xác nhận bật Dashboard là đã nghiệm thu luồng này.
4. **3–4 phút:** hai người cấp quyền mic, nghe qua Cloudflare SFU/TURN; mute/chặn đúng kênh; từ chối mic vẫn chơi được. Không dùng local-direct hay fixture để kết luận thoại thật đạt.
5. **4–5 phút:** đọc journal/outbox/race flags bằng lệnh chỉ đọc bên dưới; không in token hay chi tiết người chơi. Kiểm capacity100/hàng chờ trên admin status. Nếu sai đăng nhập/dữ liệu/quyền hoặc lỗi tăng, chạy down; chỉ rollback khi có image cũ tương thích.

```powershell
docker @prodComposeArgs exec -T game node -e "Promise.all(['alerts','status','platform/race-flags'].map(async p=>{const r=await fetch('http://127.0.0.1:9101/admin/api/'+p,{headers:{authorization:'Bearer '+process.env.ADMIN_TOKEN}});if(!r.ok)throw Error('Admin read failed');const d=await r.json();console.log(JSON.stringify(p==='alerts'?{channel:d.channel,counts:d.counts}:p==='status'?{health:d.health,outbox:d.capacity?.outbox}: {unreviewedRaceFlags:d.length}));})).catch(()=>process.exit(1))"
# Chỉ xem log tại máy riêng, không gửi log thô có dữ liệu người chơi:
docker @prodComposeArgs logs --since 5m --tail 80 game auth-worker storage-worker cloudflared
```

~19h30 sau khi Claude gắn miền frontend: <https://phocang.app/>; kiểm `Invoke-RestMethod 'https://phocang.app/version.json'` đúng SHA và lặp anonymous/WS/thoại ngắn. Up không tự gắn tên miền hoặc đổi Worker/DNS.

## Đủ / còn thiếu

**Đủ để Claude thực hiện lần bật có kiểm soát:** private runtime, tất cả tệp khóa, image đã dựng, Compose hợp lệ, runner read-only, lệnh backup→migration→up→health→tunnel, down và cơ chế rollback về image trước cho các lần nâng cấp sau.

**Chưa nghiệm thu:** backup/restore production thật (lượt này không chạy backup), offsite và lịch backup hằng ngày/watchdog ngoài game chưa cài; backup pg_dump hiện chỉ schema game, không phải snapshot toàn bộ Auth/Storage metadata của Supabase (byte bucket được sao lưu riêng khi bật). Chưa có image production trước để chứng nhận rollback lần cài đầu. Chưa áp13migration, chưa kiểm tunnel/public health/frontend SHA, Anonymous/linking/thoại/người chơi thật trên hạ tầng cuối; chưa đo tải lại hay đóng các gate nội dung/gameplay khác. Game Storage còn giới hạn10GiB của ứng dụng; cảnh báo dùng ngưỡng này, DB budget8GiB; không tự đổi quota Dashboard gói PRO. Máy phải bật Docker và không ngủ khi chủ dự án chơi; lượt này không đổi power policy/cài scheduled task.

**Dọn bằng chứng:** GNU tar trong PATH hiểu `C:` là remote đã được thay bằng tar Windows; bản xuất chỉ lấy đầu vào image để tránh tài sản web nặng. Automatic approval review từ chối thao tác xóa hai thư mục xuất lỗi với lý do `blocked by policy`; không thử lại/né chặn. Giữ `.hp-prod/releases/21e7eef261127c59da31709da9a540cefb217ebc.failed-export` và cùng tên đuôi `.failed-full-export`. Đây chỉ là bản xuất mã cục bộ; bản dùng thật là thư mục `<SHA>` không đuôi lỗi.
