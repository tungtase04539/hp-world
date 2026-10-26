# OPS-DRILL — lệnh đã chạy tại máy Windows

Ngày 26/10/2026, nhánh d-opsdrill. Bằng chứng máy này: `C:/Users/Admin/hp-world-work/phaseD/rel/ops-evidence/`. Không dùng credential production trong drill. Các script tạo dữ liệu tổng hợp, giữ khóa tạm ngoài backup và dọn DB/container/volume thử trong finally. Chạy từ gốc checkout; cần Node24, dependencies server và Docker sẵn sàng.

## Dump / mã hóa / toàn vẹn / restore PostgreSQL17

```powershell
npm ci --prefix server --ignore-scripts
$env:PG_BIN_DIR="$env:TEMP/hp-opsdrill/portable/pgsql/bin"
$env:OPS_DB_DOCKER='yes'
node server/ops/drill-db.mjs C:/Users/Admin/hp-world-work/phaseD/rel/ops-evidence/docker-final
```

Chọn thư mục bằng chứng MỚI khi chạy lại (script không ghi đè archive). PG_BIN_DIR là thư mục client17 portable đã tải từ EDB; server và client backup trong chế độ này đều là Docker postgres:17. Portable client dùng để createdb/version; server17.11, portable17.6. Image hiện có có digest `sha256:2d2b8998d31037bf721cfdf764d76ba74171b4fab3431b7f72c27c56ddbdf9e3`.

Lệnh cốt lõi do script thực thi:

```text
docker run -d --name hp-opsdrill-db -p 127.0.0.1:10640:5432 -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17
node server/scripts/supabase-backup.mjs dump <evidence>/synthetic.dump.enc
node server/scripts/supabase-backup.mjs restore <evidence>/synthetic.dump.enc
docker rm -f -v hp-opsdrill-db
```

`BACKUP_DB_URL_FILE`/`BACKUP_KEY_FILE` trỏ tệp tạm ngoài repo; URL source/target riêng, key32byte riêng với archive; `RESTORE_DISPOSABLE=yes`. Script backup thực thi pg_dump custom `--schema=game --format=custom --enable-row-security --no-owner --no-privileges`; restore `--exit-on-error --single-transaction`. HPDB1 + AES256GCM giữ nguyên quy trình hiện có. Auth UUID fixture được tạo ở đích trước restore: dump game **không chứa Auth/Storage**. Kiểm SHA256 archive đọc lại; thử hỏng tag và sai khóa, xác nhận DB đích không đổi; so count/SHA256 từng bảng game kể cả bảng rỗng. Khóa tạm bị xóa khi xong: archive tổng hợp lưu làm bằng chứng, không dùng làm backup vận hành.

Fallback portable đã chạy đạt bằng cùng script, bỏ OPS_DB_DOCKER:

```powershell
Remove-Item Env:OPS_DB_DOCKER -ErrorAction SilentlyContinue
node server/ops/drill-db.mjs C:/Users/Admin/hp-world-work/phaseD/rel/ops-evidence/portable
```

Client native chỉ được dùng khi PG_BIN_DIR tuyệt đối, localhost, RESTORE_DISPOSABLE=yes và client xác nhận version17. Không áp native override cho production. Backup thật vẫn cần offsite mount, khóa giữ riêng, retention và lịch `server/ops/supabase-backup.sh`; drill này không chứng nhận offsite.

## Rollback Compose bằng image cũ

Đã build image A từ worktree efb633de kèm sửa ops đang làm; B từ git archive chính xác af14bcd6. Không đổi checkout tonghop đang được tác vụ khác dùng.

```powershell
docker build -f server/Dockerfile --build-arg HPMP_BUILD=efb633de -t hp-opsdrill:a .
# B: git archive af14bcd6 server js content css assets/talent, giải nén vào $env:TEMP/hp-opsdrill/build-b
$buildDir=Join-Path $env:TEMP 'hp-opsdrill/build-b'
docker build -f "$buildDir/server/Dockerfile" --build-arg HPMP_BUILD=af14bcd6 -t hp-opsdrill:b $buildDir
node server/ops/drill-rollback.mjs C:/Users/Admin/hp-world-work/phaseD/rel/ops-evidence
```

Script pin image A/B bằng SHA, dùng Compose riêng `hp-opsdrill`, secret tổng hợp; game10641, DB10642 chỉ127.0.0.1, không tunnel/admin publish. Compose JSON ở TEMP được sinh từ script để tái lập; ordinary bridge cần cho Docker Desktop loopback forwarding. Schema public là fixture cho runtime local, không phải chứng nhận Compose Supabase/TLS/Auth thật.

Update và rollback đều dùng đúng `docker compose -p hp-opsdrill -f <fixture-compose> up -d --no-deps --no-build game` sau đổi `image` sang SHA đã lưu. Không down volume trong quá trình. Kiểm build A/B/A, SHA container cuối, wallet125 và count/hash các bảng; audit filter tăng đúng1 dòng mỗi boot, dòng cũ giữ nguyên. Giữ WS /probe qua rollback để xác nhận disconnect, mở client mới kiểm PING/PONG. Đã đo rollback tới HTTP+WS readiness **2006ms**. Chưa kiểm phục hồi phiên người chơi Google/gameplay thật. Chỉ sau toàn bộ kiểm tra, finally mới `down --volumes --remove-orphans` cho project thử này.

## Cảnh báo và giới hạn

```powershell
node server/ops/drill-alerts.mjs C:/Users/Admin/hp-world-work/phaseD/rel/ops-evidence
node --test server/test/safety_alerts.test.js server/test/pre_c2b_ops.test.js server/test/ops_static.test.js
```

`health-alerts.mjs` kiểm sáu probe: server chết; DB lỗi/outbox>=300s hoặc100 pending; quota>=80%; disk<20% hoặc<5GiB; tunnel readiness lỗi; backup verify lỗi. Ngưỡng outbox là ngưỡng drill mới, cần owner chốt theo tải. Drill tiêm kết quả probe, chạy evaluator thật và createAlerts thật qua fetch giả chỉ ghi tệp, mỗi loại5 lần:1 phát/4 chặn. Cooldown60s, tổng30/h; recovery sau cooldown được kiểm riêng. Không gửi Telegram/email. Crash/backup trước sửa gửi5/5; nay bỏ miễn cooldown.

Phải gắn collector thật và lịch vào supervisor ngoài process game trước mở: DB SELECT/outbox tuổi, Storage bytes gồm pending/deletion, statfs, tunnel readiness riêng, backup authenticate/restore age, HTTP+WS. Cooldown của createAlerts ở RAM, khởi động lại mất state; không chứng nhận chống spam xuyên crash-loop của supervisor. Cần thử người nhận thật và giữ state/incident ngoài game. Không dùng watchdog reliable.mjs nguyên bản cho Compose Supabase vì phụ thuộc db/portal.
