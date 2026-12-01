# OPS1 — checklist máy Windows, máy chủ giữ TẮT

Ngày lập: 04/11/2026. Claude chạy tuần tự trong PowerShell của **Admin đang đăng nhập**, không Run as administrator. Các thay đổi dưới đây chỉ là tệp vận hành, bản sao ciphertext, tag ảnh và container tạm; không triển khai, không mở tunnel, không sửa dữ liệu production. Không dùng D3 supervisor. Không dùng `prod_up.ps1 -ExecuteProduction`, `docker start phocang-prod-*`, prune hay thao tác với container khác.

Các biến dưới đây đều là đường dẫn tuyệt đối. Thay `MERGE_SHA_40_HEX` bằng SHA đã gộp và `ABSOLUTE_REPO_PATH` bằng repo tin cậy có commit đó. Không dùng SHA minh họa `000…`. `READ-ONLY-LOCAL` cho phép ghi tệp cấu hình/bằng chứng cục bộ, nhưng không đổi game/container production. Kiểm `$LASTEXITCODE` sau mỗi lệnh native; có lỗi thì dừng bước, giữ máy chủ tắt.

1. **[READ-ONLY-LOCAL] Tiền điều kiện.**

   ```powershell
   $ErrorActionPreference = 'Stop'
   $env:HPW_NO_DEPLOY = '1'
   $env:HPW_NO_PROD = '1'
   $OpsSha = 'MERGE_SHA_40_HEX'
   $OpsRepo = 'ABSOLUTE_REPO_PATH'
   if ($OpsSha -notmatch '^[0-9a-f]{40}$') { throw 'SHA đầy đủ bắt buộc' }
   $OpsRoot = 'C:/Users/Admin/.hp-prod'
   $OpsExport = "C:/Users/Admin/.hp-prod/ops/$OpsSha"
   $OpsNode = 'C:/Program Files/nodejs/node.exe'
   $OpsDocker = 'C:/Program Files/Docker/Docker/resources/bin/docker.exe'
   $OpsGit = 'C:/Program Files/Git/cmd/git.exe'
   $OpsConfig = 'C:/Users/Admin/.hp-prod/ops1.json'
   $OpsTools = "$OpsExport/server/ops/prod"
   & $OpsDocker version
   if ($LASTEXITCODE -ne 0) { throw 'Docker chưa sẵn sàng; xem quy trình sua-docker, không tiếp tục' }
   Get-PSDrive C | Select-Object Name,Free,Used
   if ((Get-PSDrive C).Free -lt 30GB) { throw 'Cần ít nhất 30 GB trống' }
   & $OpsDocker ps -a --filter 'label=com.docker.compose.project=phocang-prod' --format '{{.Names}} {{.State}}'
   if ($LASTEXITCODE -ne 0) { throw 'Không đọc được trạng thái production' }
   if (Test-Path 'C:/Users/Admin/.hp-prod/ops1-serving') { throw 'Cờ serving đang tồn tại; dừng checklist và đối chiếu chủ máy' }
   & $OpsNode --version
   & $OpsGit -C $OpsRepo cat-file -t $OpsSha
   ```

   Mong đợi: Node 24, Docker trả cả client/server, C: ≥30 GB, đúng bốn `phocang-prod-*` đều `exited`, Git trả `commit`. Dừng nếu bất kỳ điều kiện nào sai hoặc Docker/context không phải máy đã kiểm ngày 04/11. Nếu Docker lỗi, đọc `Get-Content -LiteralPath "$OpsRepo/server/ops/sua-docker.ps1"`; quy trình sửa Docker có thể ảnh hưởng dự án khác nên xử lý ngoài checklist và kiểm lại bước 1, không tự chạy sửa. Dọn: không có tài nguyên được tạo.

2. **[READ-ONLY-LOCAL] Export bất biến, không chạy tác vụ từ worktree.**

   ```powershell
   if (Test-Path -LiteralPath $OpsExport) { throw 'Đích export đã tồn tại; kiểm lại thay vì ghi đè' }
   New-Item -ItemType Directory -Path $OpsExport | Out-Null
   & $OpsGit -C $OpsRepo archive --format=tar "--output=C:/Users/Admin/.hp-prod/ops/$OpsSha.tar" $OpsSha server
   if ($LASTEXITCODE -ne 0) { throw 'git archive lỗi' }
   & 'C:/Windows/System32/tar.exe' -xf "C:/Users/Admin/.hp-prod/ops/$OpsSha.tar" -C $OpsExport
   if ($LASTEXITCODE -ne 0) { throw 'export lỗi' }
   Push-Location "$OpsExport/server"
   try {
     & 'C:/Program Files/nodejs/npm.cmd' ci --omit=dev --ignore-scripts --no-audit --no-fund
     if ($LASTEXITCODE -ne 0) { throw 'dependencies lỗi; không cài lịch' }
   } finally { Pop-Location }
   & $OpsNode --check "$OpsTools/backup.mjs"
   ```

   Mong đợi: export chứa `server/ops/prod/` và dependencies production. Cài npm chỉ ở host có mạng; tuyệt đối không thực hiện trong hộp. Dừng nếu archive/cài đặt thất bại hoặc SHA không đúng. Dọn: sau khi đã kiểm export, `Remove-Item -LiteralPath "C:/Users/Admin/.hp-prod/ops/$OpsSha.tar"`; giữ export suốt thời gian task tham chiếu. Export lỗi chỉ được xóa **đúng thư mục SHA mới vừa tạo**, không đụng các export đang dùng.

3. **[READ-ONLY-LOCAL] Cấu hình đường dẫn và ACL.**

   ```powershell
   if (Test-Path -LiteralPath $OpsConfig) { throw 'Config đã tồn tại; kiểm bản hiện có, không ghi đè' }
   Copy-Item -LiteralPath "$OpsTools/ops1.example.json" -Destination $OpsConfig
   & 'C:/Windows/System32/notepad.exe' $OpsConfig
   ```

   Điền `repo=$OpsRepo`, `opsExport=$OpsExport`; đường dẫn key32, URL DB đọc sao lưu, CA, config Storage, service role, health URL phải trỏ đến tệp bí mật **hiện có ngoài repo, ngoài staging/scratch/đích backup**. Không dán bí mật vào ops1.json. Chọn target sau quyết định cuối trang; xóa target chưa chọn. VPS đã biết: `103.161.17.27`, port `26266`, key `C:/Users/Admin/.ssh/hp_vps_ed25519`; user, thư mục riêng và host fingerprint phải xác minh, không đoán. `knownHostsFile` phải có khóa host đã kiểm độc lập, SSH bắt buộc `StrictHostKeyChecking=yes`. Không chép key lên VPS/OneDrive. Để thử native PG17, thêm `"pgBinDir":"C:/ABSOLUTE/PATH/PG17/bin"`; mặc định không cần.

   ```powershell
   $OpsC = Get-Content -Raw -LiteralPath $OpsConfig | ConvertFrom-Json
   $OpsFiles = @($OpsConfig,$OpsC.dbUrlFile,$OpsC.keyFile,$OpsC.caFile,$OpsC.storageConfigFile,$OpsC.storageKeyFile,$OpsC.healthUrlFile)
   $OpsFiles += @($OpsC.targets | Where-Object kind -eq 'ssh' | ForEach-Object { $_.keyPath; $_.knownHostsFile })
   & "$OpsExport/server/ops/bao-ve-bi-mat.ps1" -Files $OpsFiles -NoPause
   if ((Get-Item -LiteralPath $OpsC.keyFile).Length -ne 32) { throw 'Key không đúng 32 byte' }
   New-Item -ItemType Directory -Force -Path $OpsC.stateDir,$OpsC.stagingDir,$OpsC.scratchDir | Out-Null
   ```

   Mong đợi: key32 ngoài đích, ACL chỉ Admin; không có placeholder; cờ serving vẫn vắng. Dừng nếu cần mật khẩu/đăng nhập/quyền còn thiếu hoặc `operation.lock` đang bị giữ. Dọn: không xóa bí mật; config sai sửa bằng editor. Không tạo hay thay key mã hóa của bản cũ.

4. **[READ-ONLY-LOCAL] Tái hiện readiness trước cài.**

   ```powershell
   & $OpsNode "$OpsTools/readiness.mjs" --config $OpsConfig
   if ($LASTEXITCODE -ne 0) { throw 'Readiness không đọc được cấu hình' }
   ```

   Mong đợi trên máy chưa làm OPS1: đúng sáu dòng `missing`: offsiteBackup, schedule, restoreDrill, watchdog, rollbackImage, authSnapshot. Bốn dump trên C: không thay thế offsite. Dừng nếu JSON hỏng, đường dẫn sai, hoặc có `ready` chưa có bằng chứng. Dọn: không có.

   **[READ-ONLY-PROD] Kiểm quyền Auth trước backup.** Chỉ SQL đọc, dùng tệp URL/CA, không đưa URL vào argv/stdout:

   ```powershell
   $env:OPS1_CONFIG_FILE = $OpsConfig
   $OpsPrivilegeProbe = @'
   import fs from 'node:fs';
   import { createRequire } from 'node:module';
   const c=JSON.parse(fs.readFileSync(process.env.OPS1_CONFIG_FILE,'utf8').replace(/^\uFEFF/,''));
   const {Client}=createRequire(c.opsExport+'/server/package.json')('pg');
   const d=new Client({connectionString:fs.readFileSync(c.dbUrlFile,'utf8').trim(),ssl:{ca:fs.readFileSync(c.caFile,'utf8'),rejectUnauthorized:true},connectionTimeoutMillis:10000});
   try {
    await d.connect(); await d.query('BEGIN READ ONLY');
    const r=await d.query("SELECT has_table_privilege(current_user,'auth.users','SELECT') AS users_select,has_table_privilege(current_user,'auth.identities','SELECT') AS identities_select");
    console.log(JSON.stringify(r.rows)); await d.query('ROLLBACK');
    if(!r.rows[0].users_select||!r.rows[0].identities_select)process.exitCode=1;
   } catch { console.error('Auth privilege probe failed'); process.exitCode=1; }
   finally { await d.end(); }
   '@
   $OpsPrivilegeProbe | & $OpsNode --input-type=module
   if ($LASTEXITCODE -ne 0) { throw 'Auth privilege chưa đạt' }
   Remove-Item Env:OPS1_CONFIG_FILE
   ```

   Mong đợi hai boolean `true`; không in tên tài khoản hay endpoint. Dừng nếu false/lỗi; không tự GRANT. Cleanup: `ROLLBACK`, đóng client.

5. **[READ-ONLY-PROD] Sao lưu theo kế hoạch rồi thật.**

   ```powershell
   & $OpsNode "$OpsTools/backup.mjs" plan --config $OpsConfig
   if ($LASTEXITCODE -ne 0) { throw 'Backup plan lỗi' }
   & $OpsNode "$OpsTools/backup.mjs" run --config $OpsConfig
   if ($LASTEXITCODE -ne 0) { throw 'Backup lỗi; không prune thủ công' }
   Get-Content -Raw -LiteralPath "$($OpsC.stateDir)/backup-status.json"
   ```

   Mong đợi game → Auth → Storage dump → Storage verify → GCM tất cả → manifest → chép mọi target → đọc lại sha256 → retention; status có `lastError:null`, `authVerified:true`, mọi target có bộ mới verified. Chỉ reads Supabase (dump/list/download). Với OneDrive phải nhìn trạng thái sync hoàn tất và mở kiểm tên/hash trên cloud; local read-back chưa chứng minh upload. VPS chỉ nhận ciphertext và manifest không chứa đường dẫn key. Dừng nếu mismatch, hết chỗ, Auth thiếu quyền, sync tắt hoặc khóa bận (`skipped_operation_lock`, không tính là thành công). Dọn: giữ staging khi lỗi để điều tra, không xóa đích; sau thành công đã có offsite/drill, có thể dọn đúng bộ staging theo quy trình tài liệu vận hành. Không xóa bộ đích ngoài retention.

6. **[LOCAL-THROWAWAY] Chứng minh đường Windows → container sibling trước drill.**

   ```powershell
   $OpsTmp = 'hp-ops1-drill-connect-' + [Guid]::NewGuid().ToString('N')
   $OpsProbeName = 'hp-ops1-client-connect-' + [Guid]::NewGuid().ToString('N')
   try {
     & $OpsDocker run -d --pull never --name $OpsTmp --label hp.ops1=drill -p 127.0.0.1::5432 --memory 512m --cpus 1 --tmpfs '/var/lib/postgresql/data:rw,noexec,nosuid,size=384m' -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17
     if ($LASTEXITCODE -ne 0) { throw 'Container nháp lỗi' }
     $OpsBinding = (& $OpsDocker port $OpsTmp 5432/tcp).Trim()
     if ($OpsBinding -notmatch '^127\.0\.0\.1:([0-9]+)$') { throw 'Bind không chỉ loopback' }
     $OpsPort = $Matches[1]
     Start-Sleep -Seconds 10
     & $OpsDocker run --rm --pull never --name $OpsProbeName --label hp.ops1=client postgres:17 pg_isready -h host.docker.internal -p $OpsPort -U postgres
     if ($LASTEXITCODE -ne 0) { throw 'Không tới DB qua host.docker.internal; dùng pgBinDir PG17 hoặc dừng' }
   } finally {
     $OpsInspect = (& $OpsDocker inspect $OpsTmp | ConvertFrom-Json)[0]
     if ($OpsInspect.Name -eq ('/' + $OpsTmp) -and $OpsInspect.Config.Labels.'hp.ops1' -eq 'drill') { & $OpsDocker rm -f -v $OpsTmp }
   }
   ```

   Mong đợi `accepting connections`; chỉ container `hp-ops1-*` tạm. `-v` là ngoại lệ hẹp bắt buộc sau kiểm nhãn của container tạm, không dùng `--volumes`. Dừng nếu không ready. Khi alias không tới được, cấu hình `pgBinDir` tuyệt đối trỏ client PostgreSQL17, kiểm `& 'C:/ABSOLUTE/PATH/PG17/bin/pg_restore.exe' --version`, chạy lại plan/drill với native fallback; tuyệt đối không đổi sang bind `0.0.0.0`. Cleanup nằm trong finally; nếu label sai thì giữ nguyên và điều tra, không xóa.

   **[LOCAL-THROWAWAY] Restore từ bản ngoài máy.**

   ```powershell
   $OpsTarget = $OpsC.targets[0].id
   & $OpsNode "$OpsTools/restore-drill.mjs" plan --config $OpsConfig --set latest --from $OpsTarget
   if ($LASTEXITCODE -ne 0) { throw 'Drill plan lỗi' }
   & $OpsNode "$OpsTools/restore-drill.mjs" run --config $OpsConfig --set latest --from $OpsTarget
   if ($LASTEXITCODE -ne 0) { throw 'Drill lỗi; đọc status và kiểm cleanup' }
   Get-Content -Raw -LiteralPath "$($OpsC.stateDir)/restore-drill-status.json"
   & $OpsDocker ps -a --filter label=hp.ops1=drill --format '{{.Names}}'
   ```

   Mong đợi `degraded:false`, `forceRls:true`, `accountsNonEmpty:true`, migration và bảng hash/count khớp archive, `rtoMs`, `cleanup:complete`; lệnh ps cuối không có dòng. Chạy lại `--from` với target còn lại nếu muốn chứng minh cả hai đường lấy lại. Dừng nếu degraded, lỗi Auth type/DDL, count/hash sai, RLS thiếu, archive lớn vượt hạn RAM/tmpfs, hay container sót. Không đổi dump/RLS/checksum để làm xanh. Cleanup tự kiểm nhãn rồi rm đúng tên, xóa scratch; PGDATA ở tmpfs, cleartext không ghi ra file host. Không restore Storage.

7. **[READ-ONLY-LOCAL] Ảnh rollback đầu tiên: chọn, xuất, kiểm, ghim.**

   ```powershell
   & $OpsNode "$OpsTools/rollback-image.mjs" plan --config $OpsConfig
   if ($LASTEXITCODE -ne 0) { throw 'Không có ancestor image đủ label; không đoán revision' }
   & $OpsNode "$OpsTools/rollback-image.mjs" capture --config $OpsConfig --dry-run
   & $OpsNode "$OpsTools/rollback-image.mjs" capture --config $OpsConfig
   if ($LASTEXITCODE -ne 0) { throw 'Export rollback lỗi' }
   ```

   Mong đợi newest non-current prod image có revision là tổ tiên releaseSha, tag `hpworld-game:rollback-known-good-<rev12>`, file gzip và manifest đã verify ở mọi target. Dừng nếu Git không có lịch sử/label, tag collision hoặc hash sai; không chọn current tự động. Có thể chỉ định `--image <immutable-id>` đã kiểm. Cleanup: giữ export; retention chỉ giữ hai export hoàn chỉnh mới nhất.

   **[LOCAL-THROWAWAY] Kiểm migration trong ảnh, không chạy game.**

   ```powershell
   & $OpsNode "$OpsTools/rollback-image.mjs" verify --config $OpsConfig
   if ($LASTEXITCODE -ne 0) { throw 'Verify rollback lỗi' }
   Get-Content -Raw -LiteralPath "$($OpsC.stateDir)/rollback-status.json"
   ```

   Mong đợi `compatible`: migration của ảnh là tập con có checksum đúng của DB đã drill. Container `hp-ops1-verify-*`, entrypoint node, network none, read-only, `--rm`; không chạy entrypoint game. Dừng nếu incompatible; image cũ không được phép tự migrate DB. Cleanup tự `--rm`.

   **[READ-ONLY-LOCAL] Ghim metadata, rồi dry-run quy trình cũ.**

   ```powershell
   & $OpsNode "$OpsTools/rollback-image.mjs" pin --config $OpsConfig --dry-run
   & $OpsNode "$OpsTools/rollback-image.mjs" pin --config $OpsConfig --apply
   if ($LASTEXITCODE -ne 0) { throw 'Pin lỗi' }
   & "$OpsRepo/phaseD/rel/prod_rollback.ps1" -Repo $OpsRepo
   ```

   Mong đợi chỉ `previousImage` và `previousBuild` đổi, BOM giữ, `.bak-<UTC>` tồn tại. Verification phải trong 7 ngày. Sau mỗi drill tuần, chạy lại `verify`; OPS1 chưa cài task riêng cho việc kiểm ảnh. Không dùng `--replace` lần đầu; nếu có pin cũ thì đối chiếu trước. Script PowerShell cuối **không có `-ExecuteProduction`**, chỉ config/inspect và in `DRY RUN`. Dừng nếu vẫn unavailable hay inspect sai. Cleanup: không xóa `.bak`; giữ để phục hồi metadata khi cần. Không thực hiện rollback thật trong OPS1.

8. **[INSTALLS-SCHEDULE] Sinh XML, cài bốn task, đọc lại và ghi receipt.**

   ```powershell
   & $OpsNode "$OpsTools/schedule.mjs" xml --config $OpsConfig --out 'C:/Users/Admin/.hp-prod/ops1-tasks'
   if ($LASTEXITCODE -ne 0) { throw 'XML lỗi' }
   $OpsTasks = [ordered]@{'Backup'='backup.xml';'Restore drill'='restore-drill.xml';'Watchdog'='watchdog.xml';'Heartbeat'='heartbeat.xml'}
   foreach ($OpsTask in $OpsTasks.GetEnumerator()) {
     & 'C:/Windows/System32/schtasks.exe' /Create /TN ("PhoCang OPS1 - " + $OpsTask.Key) /XML ("C:/Users/Admin/.hp-prod/ops1-tasks/" + $OpsTask.Value)
     if ($LASTEXITCODE -ne 0) { throw 'Cài task lỗi; không ghi receipt' }
     & 'C:/Windows/System32/schtasks.exe' /Query /TN ("PhoCang OPS1 - " + $OpsTask.Key) /XML
     if ($LASTEXITCODE -ne 0) { throw 'Không đọc lại được task' }
   }
   $OpsNames = @($OpsTasks.Keys | ForEach-Object { 'PhoCang OPS1 - ' + $_ })
   $env:OPS1_CONFIG_FILE = $OpsConfig
   $env:OPS1_TASK_NAMES = ($OpsNames | ConvertTo-Json -Compress)
   foreach ($OpsTaskName in $OpsNames) {
     $OpsTaskXml = [xml](& 'C:/Windows/System32/schtasks.exe' /Query /TN $OpsTaskName /XML | Out-String)
     if ($LASTEXITCODE -ne 0 -or $OpsTaskXml.Task.Actions.Exec.Command -ne ($OpsNode -replace '/', '\')) { throw 'Sai node.exe trong task' }
     if (-not $OpsTaskXml.Task.Actions.Exec.Arguments.Contains(($OpsExport -replace '/', '\') + '\server\ops\prod\')) { throw 'Task không trỏ export SHA đã chọn' }
     if ($OpsTaskXml.Task.Principals.Principal.LogonType -ne 'InteractiveToken' -or $OpsTaskXml.Task.Principals.Principal.RunLevel -ne 'LeastPrivilege') { throw 'Sai quyền task' }
   }
   & $OpsNode --input-type=module -e "import fs from 'node:fs';import{pathToFileURL}from'node:url';const c=JSON.parse(fs.readFileSync(process.env.OPS1_CONFIG_FILE,'utf8').replace(/^\uFEFF/,''));const{atomicJson}=await import(pathToFileURL(c.opsExport+'/server/ops/prod/lib.mjs'));atomicJson(c.stateDir+'/schedule-status.json',{installed:true,installedUtc:new Date().toISOString(),opsExport:c.opsExport,tasks:JSON.parse(process.env.OPS1_TASK_NAMES)});"
   Remove-Item Env:OPS1_CONFIG_FILE,Env:OPS1_TASK_NAMES
   & 'C:/Windows/System32/schtasks.exe' /Run /TN 'PhoCang OPS1 - Watchdog'
   ```

   Mong đợi đúng 4 tên riêng, Actions trỏ node.exe tuyệt đối và `ops/<SHA>/...`, InteractiveToken + LeastPrivilege, không password; daily 02:15 VN, Sunday 03:30 VN, watchdog logon/restart, heartbeat 10 phút. Đọc XML trả lại trước khi ghi receipt; không ghi nếu đường dẫn/time/principal sai. Task cần tài khoản còn đăng nhập; lock màn hình được, sign-out thì không bảo đảm chạy. Cài không `/F` để tránh đè task cũ. Watchdog task chỉ quan sát, không mở game. Dừng nếu task đòi admin/password hay trỏ worktree.

   Cleanup/uninstall đúng bốn task (cũng dùng nếu cài dở, không đụng D3):

   ```powershell
   & 'C:/Windows/System32/schtasks.exe' /End /TN 'PhoCang OPS1 - Watchdog'
   & 'C:/Windows/System32/schtasks.exe' /Delete /TN 'PhoCang OPS1 - Backup' /F
   & 'C:/Windows/System32/schtasks.exe' /Delete /TN 'PhoCang OPS1 - Restore drill' /F
   & 'C:/Windows/System32/schtasks.exe' /Delete /TN 'PhoCang OPS1 - Watchdog' /F
   & 'C:/Windows/System32/schtasks.exe' /Delete /TN 'PhoCang OPS1 - Heartbeat' /F
   Remove-Item -LiteralPath "$($OpsC.stateDir)/schedule-status.json" -ErrorAction SilentlyContinue
   ```

   Không chạy block uninstall nếu muốn giữ lịch. Nếu cưỡng bức dừng giữa vòng, lock OPS1 có thể còn; kiểm PID trong tệp lock trước khi dọn đúng lock đó.

9. **[READ-ONLY-LOCAL] Canh khi OFF và heartbeat độc lập.**

   ```powershell
   & $OpsNode "$OpsTools/watchdog.mjs" once --config $OpsConfig
   if ($LASTEXITCODE -ne 0) { throw 'Watchdog lỗi' }
   & $OpsNode "$OpsTools/watchdog.mjs" check-heartbeat --config $OpsConfig
   Get-Content -Raw -LiteralPath "$($OpsC.stateDir)/watchdog-state.json"
   Get-Content -LiteralPath 'C:/Users/Admin/.hp-prod/ops-alerts/events.jsonl' -Tail 20
   & 'C:/Windows/System32/schtasks.exe' /Query /TN 'PhoCang OPS1 - Heartbeat' /V /FO LIST
   ```

   Mong đợi `intentionally_off`, heartbeat mới, `stale:false`; không thêm `health_down`/`tunnel_down` khi OFF. Backup/drill/disk/Docker/rollback có thể vẫn cảnh báo và phải xử lý. Cảnh báo chỉ vào journal; khi game được chủ máy mở trong việc khác, importer đưa vào trang admin. Không cần bật game để kiểm file. Dừng nếu probe ghi/mở container production hoặc có lỗi state. Cleanup không có; không tạo `ops1-serving` trong checklist này.

10. **[READ-ONLY-LOCAL] Readiness sau checklist và bàn giao.**

   ```powershell
   & $OpsNode "$OpsTools/readiness.mjs" --config $OpsConfig
   & $OpsDocker ps -a --filter 'label=com.docker.compose.project=phocang-prod' --format '{{.Names}} {{.State}}'
   & $OpsDocker ps -a --filter label=hp.ops1=drill --format '{{.Names}}'
   ```

   Mong đợi sáu `ready`, có caveat OneDrive/SSH; vẫn bốn production container exited, không drill sót. Nếu còn quyết định chưa chốt, ghi đúng `missing/stale`, không tự tạo receipt để làm xanh. Dừng nghiệm thu host nếu bất kỳ mục thiết yếu chưa đạt. Dọn: xóa đúng ciphertext staging đã có offsite và drill thành công để tránh C: tăng vô hạn; giữ key riêng, status/journal/manifest, export đang được task dùng và bộ drill được retention bảo vệ.

> **Owner decisions**
>
> - Đích ngoài máy: đề xuất một thư mục OneDrive đang sync **và** một thư mục VPS chỉ ciphertext. OneDrive sync tắt thì không đạt off-machine; VPS `103.161.17.27:26266` dùng chung box farm nên không phải miền rủi ro độc lập. User/thư mục/quota/host fingerprint VPS còn phải xác minh.
> - `keep`: mặc định 14 bộ hoàn chỉnh mỗi đích, cộng bộ drill thành công gần nhất; export rollback giữ 2. Chủ máy chốt N và dung lượng.
> - Giờ VN: backup 02:15 mỗi ngày, drill Chủ nhật 03:30, heartbeat 10 phút, watchdog mỗi 60 giây khi tài khoản đăng nhập. Không lưu password; nếu cần chạy lúc sign-out phải có thiết kế tài khoản vận hành riêng ở việc khác.
> - Probe uptime từ ngoài mạng nhà: chưa xây trong OPS1; chủ máy chọn điểm đo/kênh theo dõi. Không Telegram/email trong việc này.
