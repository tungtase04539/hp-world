# SRVMAC1 — công cụ máy chủ Mac, ảnh arm64 và smoke cục bộ

Ngày 2026-11-13. Nhánh `mac/SRVMAC1`. Bằng chứng: `/Users/macstudio/hp-world-work/jobs-out/SRVMAC1`.

- Base ghim trước sửa: `fa0ec520c2b5f940c933cb8e6b8d39dd8ef4e887`; mọi diff/đối chứng dùng SHA này.
- Commit mã + test + sổ tay: `03c522b76ae138c2ac874f1b8ccb88933d2e3fd7`. Commit báo cáo nối tiếp chỉ thêm tệp này.
- Kết quả: công cụ và smoke local đạt. Selector có 6 lỗi được tái hiện giống trên base, phân loại **base/env** theo MAC TEST RULE; không có lỗi mới chưa giải quyết. Không chạy full suite.
- Không có production start/stop, push, deploy, release, chuyển bí mật, gọi Supabase/tunnel API hoặc lời chủ được nhận thay điều phối. Docker mutations chỉ ở tài nguyên hpmac-*; các tải xuống là ảnh ghim của repo và npm ci trong Dockerfile. Không có child agent.

## Ảnh và số đo native

| Mục | Kết quả |
|---|---|
| Tag giữ lại | `hpmac-game:fa0ec520c2b5-arm64` |
| Image ID | `sha256:9128042a5b28de236ecc4917969c89c921b1cafdfecb258a2536023240480539` |
| Revision | `fa0ec520c2b5f940c933cb8e6b8d39dd8ef4e887` |
| Platform / Node trong ảnh | linux/arm64 / 24.21.0 |
| Kích thước ảnh | 708902662 byte |
| Dựng + image-check | 28.876 s; riêng docker build 27.820 s |
| uWS và main import | uWS arm64 OK; import /app/server/src/main.js OK; user node, read_only, network none |
| cloudflared | digest 4f6655284ab3d252b7f28fedb19fe6c8fc82ee5b1295c20ac74d475e5398a52d có linux/amd64 và linux/arm64 |
| Host / Docker | darwin arm64, Node v24.22.2; OrbStack Docker 29.8.2 linux/arm64, 30 vCPU, 16814583808 byte RAM VM |

Build xuất git archive của BASE vào thư mục tạm, không dùng cây làm việc. Frontend legacy tránh tải Dockerfile syntax frontend không ghim digest; Dockerfile và whitelist không đổi. `build_arm64.json`, `image_inspect.json`, `cloudflared_arch.txt` ghi kết quả thực.

## Smoke cuối

| Mục | Kết quả |
|---|---|
| Project / URL | hpmac-smoke / http://127.0.0.1:19153 |
| Boot đến healthy | 9.976 s, giới hạn 120 s |
| Health | 10/10: healthz_ok, build_match, transport_uws, ws_allowed_101, ws_evil_403, root_no_upgrade, status_200, admin_404, containers_healthy, no_startup_error |
| Build / transport / protocol | fa0ec520c2b5 / uws / 1 |
| WS cho phép / evil / root | 101 / 403 / 404 |
| Bot | 10/10, 60 s; accept=true, 0 lỗi, mã thoát 0 |
| RTT | 683 mẫu; p50 0.79 ms, p95 1.24 ms, p99 1.85 ms |
| Docker stats | 161.2MiB / 2GiB |
| RSS tiến trình cuối lượt | 211820544 byte (~202 MiB), gồm init + server; dưới 2 GB |
| Cleanup | down -v; 0 container/volume/network; thư mục khóa thử đã xóa |

Bằng chứng chính: `smoke.json`, `bots/report.json`, `bots/summary.json`. Bốn chỉ số nội bộ trong bot report là n/a (tick p99, RSS max, lắp snapshot p99, event-loop p99) vì không publish admin/metrics; không nhận đó là số đo. Bot được truyền --admin bằng URL game để không dò cổng job kế bên. RSS/cgroup ở bảng là phép đo riêng sau bot, không phải peak/CCU/soak. Các lượt smoke chưa đạt trước khi sửa schema/network/JSON được giữ ở smoke_attempt*. Các lỗi đó đã có bản sửa và lượt cuối đạt.

## Chính sách quyền tệp A4

Đã đo bằng DUMMY file, thư mục host 0700, bind tệp read-only vào ảnh game:

| Mode | UID 1000:1000 | UID 65532:65532 |
|---|---|---|
| 0600 | đọc được | đọc được |
| 0640 | đọc được | đọc được |
| 0644 | đọc được | đọc được |

Chọn **0600**, mode chặt nhất cả hai UID đọc được trên OrbStack này. Preflight chỉ kiểm tên, tồn tại/kích thước/quyền/chủ tệp và render; không mở runtime hoặc nội dung tệp secrets. Thư mục cha phải 0700, tệp thuộc UID hiện tại, không có symlink ancestor. Mẫu layout và đường dẫn có trong `docs/multiplayer/MAC_SERVER.md`. Đo lại bằng dummy sau khi đổi OrbStack/macOS; không tự nới quyền. `secret_mode_matrix.json` lưu 6 mã thoát 0; không có nội dung bí mật thật được đọc/in/copy.

## A0–A8 và mã thoát

| Gate | Mã thoát / kết quả | Bằng chứng |
|---|---|---|
| A0 | 0; Docker arm64; REQUIRES 15/15 | requires.json, requires-run.log, docker-arch.txt, docker_version.json |
| A1 | grep 1 = không match, đúng kỳ vọng | census.txt rỗng, trên pinned BASE |
| A2 | base-red 1 (4 fail do thiếu tính năng); final 0, 28/28, 0 fail/skip; preload 0, 28/28 | base-red.tap, final.tap, final-preload.tap |
| A2 final first-test | 1 trên detached BASE: đúng got missing; không SyntaxError/timeout/skip | base-final-first.tap; bản test cuối tự nạp register ở câu đầu |
| A3 | 0 build và image-check; CF manifest 0 | build_arm64.json, image_inspect.json, cloudflared_arch.txt |
| A4 | 0; 6/6 probe đọc được, strictest=0600 | secret_mode_matrix.json |
| A5 | 0; tất cả health + bot + RSS + cleanup đạt | smoke.json, bots/report.json |
| A6 | render 0, 42 kiểm tra; --prod thiếu dummy bind: 1 trước Docker; up thiếu cổng chủ: 2 | render.json, render_prod_missing.json (transcript rỗng), execute_refused.json |
| A7 named regression | 0; 68 pass, 0 fail/skip | regression.tap (srvmac, fix1, mp2b_fix1, ops1_guard, ops1_readiness, boot) |
| A7 brand | 0; 0 content hits | brand.log, brand.exit |
| A7 selector | 1; 763 pass, 6 base/env, 1 skip có sẵn; 52/1659 tệp, full=false | selected.tap, selected.exit, selection.json, TEST_SELECT.txt |
| A7 tracked-file hygiene | 0; 87 pass, 0 fail/skip sau staging 3 công cụ .mjs mới | staged-hygiene.tap |
| A8 | 0; 8 tệp trong WRITE_SET, Provides 8/8, 6 danh sách tài nguyên rỗng, ảnh được giữ | a8.json, readonly.diff rỗng |

Lệnh selector đã chạy:

```sh
node /Users/macstudio/hp-world-work/macq/jobs/SRVMAC1/incoming/inputs/box-attach/primer/test_select.mjs --base fa0ec520c2b5f940c933cb8e6b8d39dd8ef4e887 --run --no-cache
```

Qua deadline 2400 s. Dòng thực, không tổng hợp lại:

```text
TEST_SELECT pass=763 fail=6 files=52 ms=1435264 skip=1
```

selection.json sau staging vẫn changed=8, selected=52/1659, full=false. Không có FULL fallback. Các test driver browser được chạy đúng chế độ Node/headless/fixture sẵn có của bộ chọn; không bật các gate --gpu tùy chọn và không có tuyên bố đo GPU. Skip có sẵn: “attached inputs and recorded CSV hash, when explicitly enabled” do R0_OV không đặt.

## Sáu lỗi base/env đã đối chứng

| Tệp | Số ca | Kết quả trên BASE và candidate |
|---|---|---|
| tests/fix2fu_watchdog.test.mjs | 3 | ENOENT scandir /proc, cùng frame xb10_watchdog.mjs:17:24 |
| tests/v2/i1e_activation.test.mjs | 1 | ENOENT scandir /proc, cùng frame i1_boot_smoke.mjs:285:13 |
| tests/pages/build_pages.test.mjs | 2 | cùng danh sách source-context từ nguồn có sẵn; deploy dry-run trả 1 thay vì 2 do cổng dựng đó |

Đã chạy các ca này trên worktree **detached đúng BASE**, dùng cùng dependencies; giữ `base-watchdog.tap`, `base-i1e.tap`, `base-pages.tap`. `base-env-comparison.json` đối chiếu tên, lỗi/frame, checksum nguồn/helper và hai danh sách chẩn đoán Pages theo từng dòng/hash: 6/6 base/env, 0 UNRESOLVED. Không sửa assertion, source-text checker hoặc nguồn read-only. Login của test Pages dùng stub_wrangler, không tài khoản Cloudflare thật; không có deploy thật.

Hai fixture Linux để tiến trình con chờ sau lỗi /proc. Đã ghi cây PID và xác minh lại ancestry về shell của lượt chạy + cwd trong worktree/E trước **từng** SIGTERM/SIGKILL; không kill theo tên, cổng hoặc SHA. Chỉ PID của fixture phiên này được dọn. Bằng chứng: `owned-tree-*.json`, `owned-fixture-cleanup.jsonl`. Giữ nguyên sáu lỗi trong kết quả selector. Snapshot BASE riêng đã được dọn sau đối chứng, log và hash được giữ. Đây là lỗi có sẵn, không phải lý do NO-GO riêng theo MAC TEST RULE.

## Tham chiếu CLI

| Lệnh | Hành vi |
|---|---|
| build --ref R [--platform linux/arm64|linux/amd64] [--tag hpmac-T] [--save F.tar.gz] | archive commit, dựng đúng SHA/arch, bắt buộc image-check; gzip save không ghi đè |
| image-check TAG | Node 24 + arch + uWS thật + main import, không khởi động server |
| render --env-file F [--project hpmac-X] [--prod] | chỉ compose config; đủ hardening, không ports, bind có thật, game/workers arm64 |
| preflight [--env-file F] [--public URL] [--prod] | Docker arm64, mode 0600/0700, render; public ok=true làm FAIL another_server_live |
| health [--local URL] [--public URL] [--origin O] [--expect-build SHA] [--expect-proto N] [--project P] | HTTP, raw WS và Docker state/logs từ StartedAt; cả URL phải đạt nếu cung cấp cả hai |
| plan-up / plan-down [--image T] | chỉ in; up game→healthy→workers→cloudflared; down cloudflared→game -t 45→workers |
| rollback-plan [--image T] | R1 ảnh Mac N-1; R2 Mac tắt trước laptop; R3 rút connector |
| up|down --execute --owner-said TEXT | bắt buộc HPW_SRV_EXECUTE=1, ≥8 ký tự, preflight đạt; thiếu bất kỳ cổng nào exit 2; không chạy trong job này |
| smoke.mjs --image T --project hpmac-X [--env K=V] [--hook F.mjs] [--no-bots] [--keep] | DB/public-schema thử, port loopback 19140–19159, owner labels, cleanup; hook nhận HPMAC_URL |

Tất cả CLI có JSON (smoke luôn JSON); exit 0 đạt, 1 lỗi kiểm/chạy, 2 usage/cổng execute. Down executor cũng đòi public preflight không sống theo hợp đồng; sổ tay nêu rõ thao tác rút connector theo plan-down của điều phối khi đang phục vụ.

## Phạm vi và phần để điều phối

Tám tệp thay đổi: ba module Mac, hai compose override/smoke, server/test/srvmac.test.js, docs/multiplayer/MAC_SERVER.md và docs/SRVMAC1_REPORT.md. Incidental: **none**. Dockerfile*, docker-compose*.yml gốc, server/src/**, .env.example và KNOWLEDGE.md không đổi. Ảnh hpmac-game được giữ; hpmac-smoke/hpmac-render không còn tài nguyên.

Không đo thật amd64/save (đã có fake-runner tests), public production, CCU/soak, rollback executor hoặc các bước O1–O8 có ghi production. Chúng thuộc SRVIMG/điều phối/chủ dự án. Sổ tay tiếng Việt có layout .hp-prod, O1–O8 dưới dạng lệnh, health và R1–R3. Không có lời chủ được giả định hoặc activation-readiness production được chứng nhận.

## SRVMAC1 (2026-11-13)

- Dockerfile chỉ in trạng thái uWS; image-check phải fail thật khi native addon không nạp được.
- OrbStack hiện cho cả hai UID đọc bind tệp 0600 dưới parent 0700; giữ mode chặt nhất đã đo, không suy từ Linux hoặc tự chmod 0644.
- Config hiện chỉ cho DB_SCHEMA public/game. Stack thử dùng public + DB_MIGRATE=true, NODE_ENV=test để bot loadTest chạy được.
- Internal-only network không forward port host trên OrbStack đã đo. PostgreSQL chỉ ở backend internal; game thêm ingress với publish loopback, giữ nguyên hardening.
- Redact diagnostic/argv trước khi serialize; không regex thay giá trị trong toàn chuỗi JSON vì có thể tạo JSON sai. Ca CLI JSON hiện chạy thật và parse lại.
- Fixture /proc trên Mac có thể rò tiến trình đang chờ. Ghi ancestry/cwd trước từng signal, giữ lỗi đỏ và đối chứng base thay vì sửa cổng hoặc đụng process job khác.

Self-review TASK 1–6 và A0–A8: `self_review.md`. Không còn required FAIL chưa giải quyết. Báo cáo repo và bản jobs-out giống từng byte.

STATUS: GO
