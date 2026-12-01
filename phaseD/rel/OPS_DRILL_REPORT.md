# OPS-DRILL — 26/10/2026

**Kết luận: các drill cục bộ DB/rollback đạt; chưa xác nhận ready mở production.** Không truy cập Supabase production, không tunnel/deploy/push. Nhánh d-opsdrill, A nền efb633de + sửa ops trong worktree; B snapshot tonghop af14bcd6.

| Mục | Kết quả / số đo |
|---|---|
| Docker | Ban đầu thiếu Linux pipe rồi timeout10s/probe. Vòng chờ riêng giới hạn5phút kết thúc chưa sẵn sàng; chuẩn bị portable song song. Probe bổ sung sau fallback nhận engine29.4.3 lúc09:08 VN; hoàn tất drill Docker sau đó. Không đổi cấu hình daemon. |
| PG17 Docker dump/restore | **ĐẠT** server17.11; đủ62 migration tới195;100 account tổng hợp;124 bảng/463 dòng,6 bảng có dữ liệu, toàn bộ count+SHA256 khớp. Migration1859ms; dump+mã hóa1735ms; restore3249ms. |
| Toàn vẹn | **ĐẠT** custom pg_dump → HPDB1/AES256GCM; hash archive đọc lại khớp. Tag hỏng bị từ chối199ms; khóa sai bị từ chối; đích không đổi trước restore hợp lệ. |
| Portable fallback | **ĐẠT** PG17.6 thật, cùng62 migration/124 bảng; dump+mã hóa551ms, restore1013ms, sai khóa/tag bị chặn; DB thử đã dừng/xóa. |
| Rollback ứng dụng | **ĐẠT cục bộ** Compose A→B→A bằng SHA cũ; update2076ms, rollback2006ms tới HTTP+WS khỏe.66 bảng public, dữ liệu nghiệp vụ count/hash giữ nguyên; filter_audit tăng đúng2 dòng khởi động, bản cũ còn nguyên. WS cũ đóng, client mới PING/PONG đạt. |
| Sáu cảnh báo giả | **ĐẠT evaluator/dispatcher**: mỗi loại server/DB-outbox/quota/disk/tunnel/backup phát1/5 lần, chặn4; recovery sau60s đạt. Đầu lượt crash/backup phát5/5: đã sửa cooldown. |
| Giám sát vận hành thật | **CHƯA ĐẠT** collector/lịch ngoài process, state chống spam qua restart, nhận cảnh báo thật chưa cấu hình/kiểm. Không gán fault injection thành giám sát production. |
| VPS/Supabase runtime | **CHƯA nghiệm thu** fixture dùng Compose riêng/schema public, không dùng secret/TLS/Auth/tunnel/VAPID production. Client reconnect ở mức transport, chưa chứng nhận Google/session gameplay. |
| Dọn tài nguyên | Script xác nhận container/volume thử đã xóa; portable cluster đã dừng/xóa. Kiểm cuối không listener10640–10659/container/volume hp-opsdrill. Giữ hai image thử local và artifact mã hóa tổng hợp làm bằng chứng. |

Image A: `sha256:2b7616dfabd7c73f5cda5e82872bc362bfdc32302372d5f2d04ef4edb6973136`.

Image B: `sha256:7492a7964476126c903dc45d1625d92d0a8581389b9bea57becbe577f461df35`.

Archive Docker cuối338052byte, SHA256 `28a1c6117fdfef9ebef027ea315d29aab18762cfe50cfed5fd098482f5ca4c1c`. Đây là dữ liệu nhỏ tổng hợp, không phải RTO/RPO hay sizing production.

Bằng chứng đầy đủ: `C:/Users/Admin/hp-world-work/phaseD/rel/ops-evidence/`: docker-final/db-result.json, docker-final/table-checksums.json, rollback-result.json, rollback-checksums.json, alerts-result.json, alerts.jsonl và portable/db-result.json. Runbook có lệnh đã chạy: [OPS_RUNBOOK.md](OPS_RUNBOOK.md). RELEASE_CHECKLIST của REL-PREP nằm ngoài worktree, đã bổ sung mục OPS-DRILL bằng chứng/giới hạn; không đóng gate production.

Lỗi ban đầu đã giải quyết: Docker chưa sẵn sàng; portable pg_ctl Windows giữ pipe (chuyển stdio ignore); seed wallet dùng trùng idempotency key (đổi khóa theo UUID); tar GNU hiểu C: là remote (dùng Windows tar.exe); internal-only bridge không forward loopback từ host; audit khởi động thay đổi hợp lệ (kiểm riêng append và bảo toàn dòng cũ, không bỏ kiểm mất dữ liệu). Không sửa migration hay assertion nghiệp vụ để che lỗi.

Gói thay đổi để gộp: PG17 native fallback giới hạn disposable; drill-db/drill-rollback/drill-alerts; evaluator health-alerts; crash/backup cooldown60s; KNOWLEDGE §10 và runbook/báo cáo này. Kiểm hồi quy16/16 đạt (alerts4, ops/static/pre-C2B12), cùng ba drill thật và diff-check. Không sửa luật selfharm/start/stop.

Ngoại lệ dọn TEMP: lần portable lỗi đầu để sót `C:/Users/Admin/AppData/Local/Temp/hp-opsdrill-db-qBlf0L` (data/log). Đã xác nhận không còn postgres.exe/listener; các lần drill thành công sau đã dọn cluster riêng. Automatic approval review từ chối cả lệnh PowerShell Remove-Item -LiteralPath đã kiểm đường dẫn với lý do `blocked by policy`; không thử né chặn. Chủ máy có thể xóa thư mục TEMP cụ thể này sau khi xem log. Binary portable/build-context và hai image thử được giữ cho tái lập.

Chủ dự án/điều phối phải hoàn tất trước mở: backup offsite và bản khóa tách biệt, lịch Auth/Storage/backup cùng collector ngoài process và người nhận thật; diễn tập trên cấu hình VPS/Supabase cuối (UID/key/VAPID/TLS/ingress), xác nhận phiên người chơi và schema tương thích image cũ; chốt production SHA/image/digest. Giữ nguyên các gate Anonymous/Google/Turnstile, gameplay/content/retention/race còn mở trong C2-B và RELEASE_CHECKLIST. Không phát hành theo riêng báo cáo này.
