# Vận hành OPS1 khi máy chủ còn tắt

Quyết định ngày 04/11/2026 là **chuẩn bị, chưa bật máy chủ**. OPS1 không có hành động restart game hoặc mở tunnel. Người vận hành làm theo `docs/OPS1_HOST_CHECKLIST.md` trên máy Windows; kết quả trong hộp chỉ chứng minh mã và các tình huống mô phỏng.

| Việc | Khi chạy, giờ Việt Nam | Kết quả cần xem |
| --- | --- | --- |
| Sao lưu ngoài máy | Mỗi ngày 02:15 | `backup-status.json`, `lastError:null`, tất cả target verified |
| Thử khôi phục | Chủ nhật 03:30 | `restore-drill-status.json`, không degraded, cleanup complete |
| Bộ canh | Đăng nhập; lặp 60 giây; task tự thử lại khi tiến trình lỗi | `watchdog-state.json`, `watchdog-heartbeat.json` |
| Canh chính bộ canh | Mỗi 10 phút, task riêng | `heartbeat-check.json`; cảnh báo sau ba nhịp bị mất |
| Ảnh quay lui | Capture trước đợt phát hành; verify lại sau mỗi drill, ít nhất mỗi 7 ngày | `rollback-status.json`, export ngoài máy, compatible và pin |

Task chạy quyền người dùng hiện tại, không lưu mật khẩu. Máy ngủ/tắt hoặc tài khoản sign-out thì lịch không bảo đảm chạy; StartWhenAvailable chạy bù sau đó. Cài schedule không khởi động máy chủ game. Múi giờ có `+07:00` trong XML; kiểm giờ Task Scheduler hiển thị trên host. Bốn tên bắt đầu `PhoCang OPS1 - `, không trùng lịch D3.

Cấu hình JSON ở `C:/Users/Admin/.hp-prod/ops1.json`, chỉ chứa đường dẫn tệp bí mật. Dùng example trong export, không dùng config trong worktree. Mỗi task gọi node.exe tuyệt đối và thư mục `ops/<SHA>/server/ops/prod/`, giữ export đó dù worktree bị xóa. Không đặt key, URL DB, service token trong argv, log, Git hay thư mục backup. Key AES 32 byte phải được giữ ở nơi phục hồi riêng của chủ máy, không cùng đích ciphertext; mất key là mất khả năng phục hồi. OPS1 không tự đổi key.

`operation.lock` đang bị script release giữ sẽ làm OPS1 bỏ qua và ghi attempt/journal, exit 0. OPS1 không thể chiếm handle exclusive Windows ấy; vẫn cần người vận hành không chạy release trong lúc backup/drill. Lock nội bộ OPS1 ngăn hai backup/drill/capture/pin cùng lúc. Watchdog và heartbeat có lock riêng để không bị drill dài che mất heartbeat. Sau kill/mất điện, lock OPS1 có thể còn: đọc PID/thời gian, xác minh tiến trình đã chết và không có việc đang chạy rồi mới xóa đúng tệp `*-exclusive.lock`; không xóa `operation.lock` hay cưỡng chế tiến trình khác.

## Đọc cảnh báo khi máy chủ tắt

Cờ `C:/Users/Admin/.hp-prod/ops1-serving` **vắng** nghĩa là cố ý tắt. Bộ canh vẫn kiểm Docker, backup 26 giờ, drill 8 ngày, ảnh rollback và ổ trống dưới 5 GiB hoặc 20%. Nó ghi tình trạng container/health là `intentionally_off`, không gọi endpoint công khai và không phát `health_down`/`tunnel_down` chỉ vì đang tắt. Không tạo cờ này trong OPS1. Khi chủ máy bật game ở việc khác, mới quản lý cờ serving theo quy trình phát hành.

Journal duy nhất là `C:/Users/Admin/.hp-prod/ops-alerts/events.jsonl`, đúng thư mục đang mount read-only trong game. Bộ canh vẫn ghi khi DB/game hỏng; game nhập các sự kiện vào `admin_alerts` lúc hoạt động lại. Không Telegram/email. `createOutageRecorder` giữ thời điểm down/recovered; dedupe/cooldown và giới hạn mỗi giờ nằm trên đĩa, qua restart vẫn giữ. Tắt có chủ đích không giả mạo một lần recovered; nếu đang có outage, khoảng gián đoạn chỉ đóng khi phục vụ thực sự khỏe lại.

Các loại mới có lời nhắc tiếng Việt: `docker_down`, `restore_drill`, `restore_drill_ok`, `watchdog_stale`, `rollback_missing`. Catalog cũ giữ nguyên. Lưu ý câu hiển thị cũ của `backup_ok` nói “đã kiểm tra khôi phục”; OPS1 phát sự kiện đó sau kiểm ciphertext/transfer. **Chỉ** `restore_drill_ok` và status drill mới chứng minh đã restore. Không suy diễn từ câu cũ. Journal xoay vòng theo cơ chế sẵn có; theo dõi thường xuyên khi máy chủ tắt lâu.

## Sao lưu ngoài máy

Lệnh `backup.mjs plan --config <tệp>` hoặc `run --dry-run` in kế hoạch, không spawn, không đọc bí mật. `run` làm lần lượt game dump (`game`), Auth (`auth.users` và `auth.identities`), Storage dump và verify. Game/Auth dùng HPDB1 AES-256-GCM; Storage dùng HPIM1. Tất cả ciphertext được kiểm tag GCM offline trước khi chép, không chạy SQL trong bước kiểm mã hóa. Manifest có tên tương đối, số byte, sha256 ciphertext, UTC, releaseSha và phiên bản công cụ, không chứa tên key/URL/token.

Bộ hoàn chỉnh có thư mục `set-<UTC>`, `game-<UTC>.dump.enc`, `auth-<UTC>.dump.enc`, `storage-<UTC>/…`, `manifest-<UTC>.json` và digest của manifest. Dir target chép/fsync/đọc lại; SSH dùng key và known_hosts đã pin, vào `.incoming/`, sha256sum từng tệp rồi rename. Không có khóa mã hóa ở đích.

Đích trên cùng volume production bị từ chối, ngoại lệ rõ ràng là `dir` với `offMachine:"onedrive"`. Chỉ khai báo sau khi thực sự chọn thư mục đang đồng bộ; đọc lại local không chứng minh cloud đã nhận. Sync tắt, hết quota hay mất tài khoản làm mất tính ngoài máy. VPS nhận ciphertext nhưng dùng chung box farm, cần thư mục/user/quota riêng, quyền hạn hẹp; không dùng thư mục của tác tử hoặc đặt private key lên đó. `dir` không cùng volume vẫn cần chủ máy xác nhận đó thực sự là lưu trữ ngoài máy, không chỉ một phân vùng khác.

Retention giữ `keep` bộ **hoàn chỉnh** mới nhất (mặc định 14) và thêm bộ của lần drill thành công gần nhất. Chỉ xét xóa sau khi mọi đích đã nhận/đọc lại bộ mới; dump/copy/hash lỗi thì không prune. Bộ lỗi, thư mục lạ, tên không khớp pattern không bị xóa. Receipt thành công được fsync trước khi xóa; nếu bị ngắt thì `retentionPending:true`. Nếu chỉ bước maintenance retention lỗi sau backup đã thành công, status ghi `retentionError:true` và journal `ops`; kiểm dung lượng và xử lý đúng tên, không coi đó là mất bản backup mới. Không có giao dịch xóa đa máy: mất kết nối giữa retention có thể để một số đích giữ nhiều hơn dự kiến.

Staging được giữ để điều tra, không tự dọn vô hạn theo glob. Sau khi backup và drill thật đạt, người vận hành có thể xóa **đúng** thư mục `stagingDir/set-<UTC>` đã kiểm có bản hoàn chỉnh ở đích. Không xóa theo `game-*` ở prod backup cũ. Trước khi dọn export ảnh trong staging, xác minh manifest/hash ở đích. Theo dõi C: vì game đang tắt vẫn có công việc sao lưu.

## Thử khôi phục và phục hồi sự cố

`restore-drill.mjs plan|run --config <tệp> --from <target-id> --set latest|<UTC>` luôn lấy từ đích ngoài máy; staging không phải nguồn. Manifest được so digest/receipt và mỗi ciphertext được xác thực trước SQL. PostgreSQL17 lấy ảnh đã có với `--pull never`, tên ngẫu nhiên `hp-ops1-drill-*`, nhãn `hp.ops1=drill`, port chỉ `127.0.0.1::<5432>`, 512 MB/1 CPU. PGDATA ở tmpfs 384 MiB; không ghi plaintext vào file host hay volume bền. Dump game hoặc Auth trên 128 MiB ciphertext, SQL giải mã trên 256 MiB, hoặc bộ archive lớn vượt RAM/tmpfs phải dừng, lập kế hoạch drill riêng; không âm thầm chuyển sang volume chứa plaintext.

Auth chỉ tạo schema và hai bảng được chọn, phục hồi pre-data và COPY qua tham số SQL trong DB tạm; không mang trigger/post-data của project. Game restore dùng script cũ, local URL tạm không có mật khẩu, `RESTORE_DISPOSABLE=yes`. Trên Windows chỉ script cũ được phép dùng `host.docker.internal` để tới port loopback đã publish. Checklist bắt buộc thử đường này trước; nếu không được, chọn `pgBinDir` tuyệt đối với PG17. Không mở cổng ra LAN. Các client do OPS1 tự tạo để đọc archive dùng network none; SQL chỉ qua driver tới 127.0.0.1.

Drill kiểm migration version/checksum từ chính archive; count và sha256 mọi bảng so với dữ liệu COPY dựng lại bằng đúng kiểu PostgreSQL; FORCE RLS mọi bảng; accounts không rỗng; Storage verify; đo RTO từ fetch đến kiểm xong. Không so với DB production đang thay đổi. Backup game/Auth/Storage được lấy tuần tự, không phải một transaction xuyên ba hệ: khi máy chủ được bật lại, cần tránh thay đổi Auth/Storage trong cửa sổ snapshot; drill sẽ bắt nhiều sai lệch FK nhưng không chứng minh snapshot toàn hệ thống ở đúng một thời điểm.

Nếu archive cũ thiếu Auth, chỉ định rõ UTC: drill rút UUID accounts từ archive, tạo stub Auth và đánh dấu `degraded`. `latest` chỉ chọn bộ hoàn chỉnh có Auth. Degraded không được readiness/rollback verify chấp nhận như thành công đầy đủ. Cleanup trong finally phải inspect đúng tên/nhãn rồi `rm -f -v` đúng container đó; nhãn sai thì dừng và giữ để điều tra. Không xóa container bằng wildcard. Scratch chỉ chứa ciphertext và URL loopback, bị xóa sau drill.

Không có lệnh phục hồi production trong OPS1. Khi sự cố thật, chọn dự án Supabase **MỚI**, kiểm quyền/version/migration, chuẩn bị Auth UUID trước game, và diễn tập quy trình chuyển cấu hình ở công việc được duyệt riêng. Không restore Auth lên project production. Hai bảng Auth là snapshot danh tính tối thiểu, không phải toàn bộ GoTrue: không bao gồm sessions, refresh tokens, MFA, provider settings, SMTP, secrets hay cấu hình OAuth. Cần cấu hình lại dịch vụ và đăng nhập lại; schema Auth của project mới phải tương thích, không tự ghi đè bảng do Supabase quản lý.

Storage dùng công cụ có sẵn `supabase-storage-backup.mjs restore` **chỉ** khi cấu hình trỏ project mới và bucket rỗng, `RESTORE_STORAGE_TO_EMPTY=yes`; guard từ chối bucket có bất kỳ object nào. Không dùng lệnh đó trong drill OPS1. Bucket private `game-private`, chính sách/bucket settings cần đối chiếu lại trên project mới. Không xem bảng metadata Storage trong dump DB là bytes ảnh.

Supabase PRO có daily backup do nhà cung cấp giữ, giúp phục hồi DB theo khả năng/retention của gói tại thời điểm sự cố. Nó không thay thế bản ciphertext ngoài máy do chủ dự án kiểm soát; không tự chứng minh rằng Storage object bytes, cấu hình Auth/provider hay khả năng khôi phục từ bản của ta đã được kiểm. Không suy ra PITR nếu chưa xác minh dịch vụ đó được bật và điều khoản hiện hành.

## Ảnh quay lui

`rollback-image.mjs plan` đọc release-state có BOM, liệt kê ảnh production có label revision đầy đủ và chọn newest non-current ancestor của releaseSha. `capture` tag tên riêng `rollback-known-good-<rev12>`, save → gzip, sha256 và chép/read-back ở các đích. Giữ hai export hoàn chỉnh mới nhất. Tác vụ không build, pull, start/stop game, không prune Docker.

`verify` chạy node đọc `listMigrations()` trong ảnh, network none/read-only/entrypoint node, so tập con version+checksum với drill thành công gần nhất. Migration mới hơn trong DB được chấp nhận; cùng version khác checksum bị từ chối. Điều này chỉ là hợp đồng schema, không chứng minh toàn bộ hành vi game cũ tương thích dữ liệu mới. `pin --apply` đòi export và verify compatible trong 7 ngày, đúng immutable id/tag và cùng receipt drill; chỉ điền hai trường null (trừ `--replace` có chủ ý), giữ mọi khóa/BOM và tạo backup release-state trước. Bước proof dùng `phaseD/rel/prod_rollback.ps1` **không** `-ExecuteProduction`.

Sau Docker mất data, không restore bằng tag tải từ mạng. Chọn file gzip và manifest đã xuất ở offsite, so `Get-FileHash -Algorithm SHA256` với manifest và receipt `rollback-status.json` giữ riêng. Kiểm archive chỉ chứa RepoTags `hpworld-game:rollback-known-good-<rev12>` bằng việc đọc `manifest.json` trong gzip tar (không extract path lạ). Ví dụ Git Bash trên host, sau khi thay đúng tên đã xác minh:

```bash
sha256sum 'C:/Users/Admin/OneDrive/OPS1/rollback-<rev12>-<UTC>.tar.gz'
tar -xOf 'C:/Users/Admin/OneDrive/OPS1/rollback-<rev12>-<UTC>.tar.gz' manifest.json
'C:/Program Files/Docker/Docker/resources/bin/docker.exe' load --input 'C:/Users/Admin/OneDrive/OPS1/rollback-<rev12>-<UTC>.tar.gz'
'C:/Program Files/Docker/Docker/resources/bin/docker.exe' image inspect 'hpworld-game:rollback-known-good-<rev12>'
```

Đây là quy trình phục hồi ảnh riêng khi mất Docker, **không chạy trong checklist chuẩn bị**, không tự bật container. OPS1 runner từ chối `load` tự động vì tar có thể chứa tag bất kỳ; chỉ operator sau sha/RepoTags check mới chạy lệnh phục hồi nói trên. Dừng nếu hash/label/id khác manifest hoặc tar không đúng định dạng Docker save; không dùng prune để sửa. Sau load phải chạy verify với drill mới trước khi pin/dùng. Khôi phục ảnh không phục hồi DB; rollback không đảo migration và không đưa bản DB cũ đè production.

## Giới hạn còn mở

Hộp không có Docker, PowerShell, mạng production hay tài khoản thật. Các ca fake không chứng minh quyền dump Auth, schema Auth thực, copy OneDrive/VPS, route Docker Desktop hoặc XML được schtasks nhập đúng. Checklist host là bằng chứng còn thiếu. Khi máy nhà tắt/mất điện, watchdog và heartbeat cùng tắt; chưa có uptime probe từ ngoài mạng nhà. Readiness không gọi SSH/Supabase, nên trạng thái SSH dựa receipt gần nhất, OneDrive luôn có caveat sync; không đánh đồng sáu ready của fixture với production đã sẵn sàng bật.
