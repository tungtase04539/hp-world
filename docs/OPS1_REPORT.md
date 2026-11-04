# OPS1 — chuẩn bị vận hành, 04/11/2026

Máy chủ giữ tắt. Đã triển khai đủ bốn nhóm công cụ và checklist host. **NO-GO nghiệm thu OPS1 trong lượt này:** cổng full-suite final chưa hoàn tất trong thời hạn; không được coi là đã loại trừ hồi quy. Hộp không gọi Docker, SSH, scp, pg_dump/pg_restore thật, không nối Supabase, không push/deploy.

## Mốc đối chiếu và tái hiện

Repo được cấp chỉ có commit `2e682c2` (`base`), không có ref `noibo`/object `3c347219`. Bản archive `/work/ops1-base` giữ nguyên mã base và dùng dependencies cài sẵn. `git diff --stat 2e682c2` là phép đối chiếu thực tế; không tạo ref giả `noibo`.

T+0 gọi nền `npm test`; môi trường thu hồi tiến trình `nohup` trước output. T+6 phát hiện, chạy lại `npm test` trong phiên exec bền trên archive nguyên trạng. Đã ghi sự cố ở `/work/evidence/ops1/base-launch.txt`. Lượt final dùng đúng runner mà npm gọi, thêm heap 512 MB: `node --max-old-space-size=512 --test --test-concurrency=1 'test/*.test.js'`, không dùng wrapper npm để giữ giới hạn hai tiến trình Node bổ sung khi base đang chạy. Hai suite chồng thời gian nhưng chạy khác tệp; báo cáo không coi đây là hai lượt máy rảnh.

Fixture host ngày 04/11 trả đúng:

```text
offsiteBackup: missing — No verified complete backup on an off-machine target; same-disk release backups do not qualify.
schedule: missing — No receipt proving all four OPS1 scheduled tasks are installed.
restoreDrill: missing — No successful restore drill fetched from an off-machine target.
watchdog: missing — No watchdog heartbeat and durable probe state.
rollbackImage: missing — No pinned previousImage/previousBuild with a verified exported rollback image.
authSnapshot: missing — No authenticated snapshot of auth.users and auth.identities.
```

Test readiness đã chạy trước khi tạo module, lỗi module missing. Toàn bộ chín tệp test OPS1 cũng đã chạy trên base: 0 pass, 9 fail (8 module missing, catalog thiếu năm entry). TAP `/work/evidence/ops1/tests_base_ops1.tap`. Fixture sau checklist trả sáu ready; đây là dữ liệu giả và receipt mẫu, không phải chứng nhận host. Bản fake ciphertext không chứa dữ liệu người chơi.

## Bàn giao và bằng chứng

| Phần | Tệp | Kiểm thử | Transcript trong `dryrun/` |
| --- | --- | --- | --- |
| Readiness + guard | `server/ops/prod/lib.mjs`, `readiness.mjs` | `ops1_guard`, `ops1_readiness` | `readiness_before.txt`, `readiness_after.txt` ở evidence gốc |
| Backup + Auth/Storage | `backup.mjs`, `archive.mjs`, `targets.mjs`, `clients.mjs`, `delegate.mjs`, `server/scripts/supabase-auth-backup.mjs` | `ops1_backup` | `backup-plan.txt` |
| Restore drill | `restore-drill.mjs`, `drill-db.mjs` | `ops1_restore_drill`, `ops1_sql` | `restore-plan.txt` |
| Rollback | `rollback-image.mjs` | `ops1_rollback` | `rollback-plan.txt`, `rollback-capture.txt`, `rollback-verify.txt`, `rollback-pin.txt` |
| Watchdog + catalog | `watchdog.mjs`, additive `server/src/alert-catalog.js` | `ops1_watchdog`, `ops1_catalog` | `watchdog-off.txt` |
| Schedule | `schedule.mjs`, `ops1.example.json` | `ops1_schedule` | `schedule.txt`, `xml/*.xml` |
| Hướng dẫn | `docs/OPS1_HOST_CHECKLIST.md`, `docs/multiplayer/OPS1_VAN_HANH.md` | rà soát phạm vi, parser XML chuẩn | checklist host còn phải chạy |

Bộ kiểm mới cuối đạt **45/45**, exit 0 (`tests_final_ops1.tap`); cùng chín tệp trên base lỗi 9/9. Bộ kiểm đã qua guard, dump order, GCM tamper, read-back mismatch, dir/SSH, retention, lock, secret sentinels, local-only restore, cleanup cả success/failure, degraded Auth, migration subset, BOM/.bak/two-key pin, cooldown qua restart, heartbeat hỏng, ngưỡng 26h/8d, và XML. PGlite kiểm SQL thật offline: COPY escape, numeric/JSON/generated column, sai dữ liệu cùng count bị bắt, thiếu FORCE RLS bị bắt. Không có test gọi mạng hoặc binary Docker/SSH/PG thật. Một test đặt docker thất bại đầu PATH; runner dry-run không spawn.

Tám transcript đã được kiểm guard, 26 lệnh Docker, 0 mutation chứa tài nguyên cấm, 0 sentinel bí mật. Script tái tạo: `server/test/fixtures/ops1/transcripts.mjs`; quét bằng chứng/phạm vi: `/work/evidence/ops1/verify_scope.py`. XML cũng được Python ElementTree parse, không chỉ parser test nhỏ.

## Ranh giới an toàn

- Cho phép Docker read-only `ps`, `inspect`, `version`, `port`, `image ls/inspect`, `logs --tail`; có thể tham chiếu project production. `ps --filter label=com.docker.compose.project=phocang-prod` qua guard, `stop phocang-prod-game-1` bị chặn.
- Chặn mutation nhắc `phocang-prod`, các `supabase_*_bot-ai-demo`, `gosu-testdb`, `hp-box-*`. Chặn start/kill, compose up/down, mọi network/volume operation, prune/system/builder và alias container mutation ngoài allow-list.
- Run chỉ tên `hp-ops1-*`, ảnh `postgres:17` hoặc tag riêng `hpworld-game:rollback-known-good-<rev12>`, `--pull never`. DB tạm chỉ cổng 127.0.0.1 ngẫu nhiên, 512m/1 CPU, tmpfs 384m; không có bind writable/privileged. Node ảnh rollback chạy network none/read-only/entrypoint node.
- `-v` mặc định bị chặn; ngoại lệ hẹp duy nhất `rm -f -v` sau inspect đúng name/label container drill. `--volumes` luôn chặn. Không chạm volume/network production.
- `docker load` tự động bị chặn mạnh hơn yêu cầu vì tar có thể chứa tag bất kỳ. Tài liệu có phục hồi thủ công sau sha256 + RepoTags check, chỉ trong sự cố Docker mất dữ liệu.
- Mọi Docker call của OPS1 qua runner; script backup cũ được gọi với preload chặn spawn nội bộ, không sửa file cũ. SHA256 script cũ giữ nguyên: `814f2fcb8706cb318197e389c6e6d8099b413e5acb29280ddabfd06dbecf8ca7`.
- Key32/URL/token chỉ từ tệp riêng, ngoài repo/staging/scratch/target. Không in raw stderr hoặc secret env. Manifest chỉ ciphertext hash và metadata không nhạy cảm. SSH host key pin; không gửi key, chỉ ciphertext.
- Kiểm operation.lock trước việc và trước mỗi lệnh ngoài; skip có receipt/journal. Vẫn có race vì Node không giữ exclusive handle của PowerShell: không chạy release song song trên host. Lock chết phải kiểm PID rồi dọn đúng file, không tự phá khóa.

## Base so với final

Base full suite hoàn tất: **1.421 test, 1.403 pass, 2 fail, 16 skip**, exit 1, 4.131.377 ms (~68,9 phút). Final chạy từ khoảng 17:34 đến 18:41 UTC rồi bị dừng đúng cây tiến trình kiểm thử bằng SIGTERM để kịp chốt trong hạn 120 phút; runner exit 1. Node chốt lượt bị ngắt: **764 test đã đăng ký, 696 pass, 1 fail, 59 cancelled, 8 skip**, 4.020.099 ms (~67 phút); gồm cả 45 test OPS1 đạt. Đây **không phải** một full run đã hoàn tất; các file chưa được dispatch chưa nằm trong tổng 764. `server_final_cutoff.json` ghi thời điểm, PID và lý do. Lỗi duy nhất đã quan sát trong full final trước cutoff là `/probe…`, trùng base. Chưa biết phần test còn lại có lỗi mới hay không. Hai lỗi base cũng đã tái hiện trên final khi lọc đúng tên test (`final_base_failure_names.tap`, exit 1): `/probe answers PING, closes on anything else, enforces the per-socket limits` (open 1 thay vì 0) và `speed: < 1 ms per message (p99), deterministic` (p99 vượt 1 ms). Hai tên này là inherited theo kiểm riêng; `/probe…` còn xuất hiện trong full final dở dang. Phải chạy lại full final đến hết trước khi nghiệm thu. Logs nguyên bản: `server_base.txt`, `server_final.txt`; không sửa test cũ, không repin threshold.

| Tên test / cổng | Base đầy đủ | Final | Kết luận |
| --- | --- | --- | --- |
| `/probe answers PING, closes on anything else, enforces the per-socket limits` | fail | fail trong full dở dang và kiểm riêng | inherited |
| `speed: < 1 ms per message (p99), deterministic` | fail | fail khi lọc đúng tên; full chưa tới cổng này | inherited theo kiểm riêng |
| Lỗi mới ngoài hai tên trên | không có | chưa thấy trước cutoff; phần còn lại chưa xong | chưa thể loại trừ |
| Toàn bộ OPS1 mới | 9 tệp fail vì chức năng chưa tồn tại | 45/45 đạt riêng và trong full final dở dang | đạt |

Preship trên cả hai: 8 test, 6 pass, 2 skip, 0 fail, exit 0 (`preship_base.tap`, `preship_final.tap`). Bảo vệ phạm vi: diff `phaseD/rel server/ops/reliable.mjs server/docker-compose.prod.yml server/src/db` exit 0. Catalog base deep-equal theo từng entry, thay đổi chỉ thêm năm loại.

## Host phải chứng minh thêm

Checklist có lệnh PowerShell đường dẫn tuyệt đối, class tag, expected/abort/cleanup từng bước: Docker/30 GB/server OFF; git archive export; ACL/config; Auth SELECT privilege; dump production thật; ciphertext đã lên OneDrive/VPS; lấy lại và restore thật; sibling client qua host.docker.internal hoặc native PG17; FORCE RLS/count/hash; không còn container drill; export ảnh/read-back/subset/pin và dry-run prod_rollback; schtasks create/query; intentionally-off + heartbeat; readiness cuối. Không bước nào bật game/mở tunnel hay ghi production.

## Rủi ro và tự phê bình

OneDrive sync có thể tắt; local hash không chứng minh upload. VPS dùng chung box farm, không phải miền rủi ro độc lập, còn user/path/quota/fingerprint phải xác minh. Quyền đọc hai bảng Auth chưa biết; schema/type Auth thật có thể cần xử lý trên project mới, không được giảm guard để ép pass. Hai bảng không bao gồm toàn bộ GoTrue/session/MFA/config provider. Storage bytes phải giữ riêng; daily backup Supabase PRO không thay thế bản offsite do chủ máy nắm.

Backup ba phần tuần tự, không phải snapshot transaction xuyên DB/Auth/Storage. Game vẫn OFF, chưa có external uptime probe ngoài mạng nhà. Task InteractiveToken cần đăng nhập; mất điện/sign-out không được canh. Retention đa đích không có transaction distributed: failure maintenance có thể giữ thừa bản; staging cần chủ máy dọn đúng bộ đã verify. Dump quá 128 MiB hoặc SQL quá 256 MiB/tmpfs đầy phải dừng, chưa chứng minh scale cho dữ liệu lớn.

Tự phê bình: phát hiện muộn việc nohup bị reaped và ước lượng thấp thời gian suite làm giảm biên kiểm cuối. Phải dùng runner npm-equivalent chồng thời gian để giữ process budget; không được báo đúng nguyên văn `npm test` final. Guard/fixtures cần host review, fake commands không chứng minh môi trường thật. Mã tập trung ngắn và nhiều nhánh fail-closed; cần theo dõi vận hành thực trước khi nâng giới hạn. Cổng Acceptance 3 chưa đạt nên không đủ điều kiện GO hoặc PARTIAL theo định nghĩa yêu cầu: PARTIAL cũng đòi 1–6 giữ được cho phần đã làm. Không có mã chưa qua kiểm riêng cần revert; giữ các deliverable đã commit, nhưng phải chạy lại full suite trên cây cuối trước khi nhập nghiệm thu. Acceptance 6 được kiểm trên base thực tế 2e682c2; không thể chạy nguyên văn `git diff noibo` khi ref không tồn tại.

STATUS: NO-GO: full-suite final bị ngắt vì thời hạn, chưa loại trừ lỗi mới; bốn nhóm công cụ và 45 kiểm OPS1 đã đạt
