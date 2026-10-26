# FIX-SERVER — 26/10/2026

Phạm vi: server/retention/race/limiter/account deletion/outbox/quota của C2-B. Nhánh `fix-server`, nền `tonghop` đã gộp C2-A/B/C. Không sửa client/gameplay/copy của các FIX song song; không push/deploy, không thay Dashboard, không dùng hay in khoá production.

Đã đọc CLAUDE.md, KNOWLEDGE.md và C2A/B/C, QA-PC, REL_PREP trong thư mục bàn giao chung. `QA-MOBILE_REPORT.md` chưa tồn tại khi kiểm; không tự coi đã đọc. Có đọc thêm QA-MP. Bằng chứng: `phaseD/c2/fix-server-evidence/` ở thư mục chung ngoài worktree.

## Lỗi và kết quả

| Lỗi / mục C2-B | Kết quả, commit | Tái hiện / xác minh |
|---|---|---|
| RACE-START-STALE-STATE | Sửa `352e9f9e`: start bỏ state/checkpoint/vị trí lượt cũ | fix_server_race: trước đỏ, sau xanh |
| RACE-DT-ZERO-FALSE-FLAGS | Sửa `352e9f9e`: mẫu đứng yên cùng clock hợp lệ; dịch chuyển cùng clock vẫn bị chặn, không cộng dồn dung sai | regression zero-dt / movement |
| RACE-FLAG-DB-FLOOD | Sửa `352e9f9e`: coalesce account/race/reason60s, tối đa1024 key và8 ghi đang chờ/authority; reject vẫn hiệu lực |100 reject trùng chỉ1 ghi; nhiều key chỉ8 ghi đang chờ |
| LOGIN-LIMIT-SPENT-BEFORE-AUTH / CGNAT | Sửa `d7f52305`: budget trước verify20/s burst200 bảo vệ CPU/JWKS; budget20/h theo subject đã verify; Google giữ budget thiết bị |30 subject chung public IP không khoá nhau; subject lặp429; exhausted preverify không gọi verifier; D9 signed-JWT/Google HTTP đạt |
| AUTH-DELETION-CASCADE-WIPES-TOMBSTONE | Sửa kỹ thuật `0ee52312`, `46f63574`: migration196 SET NULL dấu xoá/chế tài;198 hoàn tất pending khi Auth xoá trực tiếp | public cascade, restricted Auth cascade với FORCE RLS, denied direct Auth reads, pending completion3/3. Open-report hold143 giữ nguyên. Thời hạn lưu pháp lý vẫn owner |
| Auth outbox network error làm dừng các job sau | Sửa `f4206445`: migration197 lưu next_attempt, retry1–60phút; catch từng job; chỉ ack2xx/404 | lỗi mạng job đầu không chặn job sau; due time bền; retry/404/ack đạt |
| Hardening sweep đồng thời ở biên service | `e529c30a`: single-flight sweep | direct concurrent-call regression trước2 remote delete, sau1. Timer wrapper cũ đã chống tick chồng; không gán đây là lỗi timer production |
| Quota / deletion outbox | Logic quota hiện có đạt; bổ sung test `e529c30a` | DB thật PGlite: hai put tranh chỗ thứ10000 chỉ1 thành công; outbox xoá lỗi vẫn chiếm quota; chỉ remote remove thành công mới có chỗ; d14b12/12 gồm2 test mới |
| DEV-PATHS-SILENT-DISABLE | Sửa `63111c93`: production game schema thiếu identity config thì startup lỗi rõ | injected missing-config fail-closed; legacy public-schema không đổi; không chứng nhận file config production |
| receipts-unbounded-db-growth | `2a285936`: số byte/ước lượng dòng receipt và backlog/retry trong admin status được bảo vệ, sampler60s, cảnh báo table>=256MiB hoặc retry>=5, gộp cảnh báo1giờ | capacity SQL và protected HTTP2/2. Không purge receipt/dedupe vì mở lại lệnh kinh tế cũ; sizing/TTL/archive cuối là quyết định owner, không tuyên bố đã giới hạn tổng DB |
| PostgreSQL17 restore chưa có drill | Đóng cổng kiểm cục bộ `369772cd`: Docker đã hoạt động trở lại | pg-drill: encrypted pg_dump, sửa tag bị từ chối trước ghi, real pg_restore, balance75/receipt/migrations/FORCE RLS đúng; PostgreSQL D14 security/Auth/quota2/2. DB/container/temp keys đã dọn. Đây không phải restore production |

Mọi gói có ghi KNOWLEDGE §10 trong cùng commit. Migration mới196–198 chỉ áp ở DB thử, chưa áp Supabase thật. Game-only restore cần Auth UUIDs/roles được chuẩn bị trước; drill chỉ dùng UUID tổng hợp. Race guard là authority được cung cấp cho phần đua, chưa có consumer gameplay thực trong source hiện tại; không coi unit/service test là chứng nhận một cuộc đua UI đầu cuối.

## Kiểm cuối

- Dependency: đã chạy `npm ci` tại gốc (thất bại vì repo không có package.json/package-lock), rồi cài đúng hai package có lockfile: `server/` và `tools/qa/`; không bỏ test vì thiếu dependency.
- Focused server:19/19 ở lượt tập trung đầu; các bổ sung sau đó retention3/3, capacity2/2, Google/admin HTTP/WS14/14, PostgreSQL thật2/2 đều đạt. Log trước sửa giữ trong *-before.log.
- `npm test` server cuối: **821 bài,817pass/3skip/1fail, chỉ SO-9** (script ACL owner không có giữ cửa sổ; ngoại lệ đã nêu trong yêu cầu). `bash tools/qa/fix_server_tests.sh`, server-final.log, exit1 do SO-9. NODE_OPTIONS hook ép mọi startServer vào10880–10897. Lượt đầu chưa có hook bị dừng và không tính là full pass. Bài PostgreSQL skip trong suite mặc định đã được chạy riêng thật2/2 trong drill; hai skip còn lại giữ nguyên như suite.
- Pages+wave7 full:80 bài,78pass/1skip/1fail vì HEAD đổi giữa lúc test đọc SHA (352e9f9e→d7f52305); không phải lỗi build/content. Retest riêng bài so SHA trên HEAD cố định369772cd đạt1/1 (pages-head-retest.log); kết quả hợp nhất79pass/1skip,0fail.
- `tests/net` đầy đủ:457 bài,454pass/1skip/2fail. Hai lỗi ngoài phạm vi: roadprobe ngưỡng2µs; D16 central-road simulation40 xe không tiến>150s. Không sửa assertion/client/traffic, bàn giao FIX-GAMEPLAY/C2-P. Không chạy benchmark/performance campaign riêng; ngưỡng timing là một phần suite bắt buộc.
- Browser qua gpulock + `tools/qa/fix_server.sh`: lite TIER1 và full TIER3, Radeon890M, exit0,0JS cả hai. Không chứng nhận Auth/Google production hay device push. Launcher dọn server10898; Chrome đóng qua g.close.
- `git diff --check` đạt. Kiểm cuối: không listener10880–10899; không container hpw-fix-server-drill còn lại; diag g.close và launcher đã đóng Chrome/server; không dừng tiến trình của việc khác. cleanup-final.json ghi nhận kết quả.

## Còn mở — ai làm

| Việc | Người/phần chịu trách nhiệm |
|---|---|
| Anonymous/signup/manual linking/Google callback và phiên người thật; Turnstile production; legacy guest→Auth inventory/mapping | Chủ dự án/Supabase Dashboard; không dùng fixture thay chứng nhận production |
| Định kỳ lưu/xoá hồ sơ vi phạm, audit, backup và receipt/archive; dung lượng DB sản xuất/ngưỡng cảnh báo | Chủ dự án quyết định pháp lý/sizing. Đã có detachment audit + telemetry; chưa có quyền tự đặt TTL cho dữ liệu chống replay |
| Áp migration196–198 và kiểm bản server trước mở online | Người vận hành release; lượt này không deploy/migrate production |
| VAPID key hiện hữu đọc được UID1000, push thiết bị thật, lịch1 worker Auth, worker Storage, alert thật, off-machine backup và rehearsal rollback VPS/ingress/tunnel/admin | Chủ dự án/vận hành; không có tài khoản/quyền/endpoint nhận thật trong nhiệm vụ này |
| Backend/online hostname, domain/Worker, pháp lý/quyền asset, nhập môn/truyện/ride/UI/traffic và C2-P | Các FIX song song/chủ dự án theo báo cáo nguồn; không sửa chồng phạm vi |
| QA-MOBILE report | Chưa được cung cấp tại đường dẫn yêu cầu |

STATUS: **FIX-SERVER COMPLETE với ngoại lệ SO-9 đã cho phép**. Net còn2 lỗi ngoài phạm vi đã bàn giao. Online chưa thể ghi READY do các cổng owner và phạm vi khác còn mở. Không push/deploy.
