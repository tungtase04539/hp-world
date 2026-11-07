# G5gcFU — STALL tại đầu vào binding

Ngày 2026-11-07 (UTC). Dispatch/archive BASE:
`103b157aa1a00e510ce7be3dea34bedc2a368cf4`. Đã đọc
`/work/attach/primer/PROJECT_PRIMER.md` trước các thao tác khác, rồi CLAUDE.md,
các mục KNOWLEDGE liên quan, báo cáo G5gc, runbook G5 và attachment sẵn có.
Một tác tử, không cài gói, không push, không chạy Chromium.

## Lý do STALL

Không tìm thấy hai tài liệu mà đề yêu cầu giữ binding:

- `C:/Users/Admin/hp-world-work/phaseD/jobs/G5gc.md` hoặc bản đính kèm
  `G5gc.md` trong hộp.
- `APPROACH_G5g.md` trong repo hoặc attachment.

Attachment thực có `/work/attach/G5g-in/APPROACH_G5.md`, COMMON, CONTRACTS,
BASE_FACTS, upstream excerpts và `/work/attach/G5gc-in/` chứa reference probes,
inventory cùng danh sách lỗi cũ. `G5gc-in/README.txt` nói rõ tài liệu binding là
job `--task-file (G5gc.md)`, không phải README. APPROACH_G5 không chứa toàn bộ
amendment A1–A6/G1–G4 của G5gc; báo cáo cũ không thay được các yêu cầu này.
Không tự dựng lại allowlist và test contract còn thiếu từ báo cáo lịch sử.
Đã gửi yêu cầu đường dẫn/nội dung chính xác trong phiên này.

Precondition đường dẫn cũng không khớp nguyên văn đề:

| Kiểm tra nội dung trên dispatch | Kết quả |
|---|---|
| `docs/G5gc_REPORT.md` tồn tại, STATUS cuối chứa NO-GO | PASS |
| `trustedContext` trong `server/src/game/jobs4/offers.js` | PASS, dòng 6/22 |
| `server/src/game/jobs4/host.js` theo glob của đề | MISSING |
| Implementation thực `js/shared/v2/jobs/host.js` | Có `trustedContext` tại dòng 22/77 |
| `js/shared/v2/jobs/weather_ctx.js` export `jobWeather` | PASS |

Lệnh `rg -n trustedContext server/src/game/jobs4/*.js` thực tế trả offers.js,
task.js và groups.js; các import đều trỏ tới shared host.js. Không tạo một
server host.js mới hoặc sửa upstream để biến precondition đường dẫn thành đạt.
Đề yêu cầu "If any is missing -> STALL, report"; cần xác nhận đây có phải đường
dẫn shared host được chủ việc dự định hay không khi bổ sung tài liệu binding.

Amendment mới A5(ii) cho bound sampler trên ONE `W = jobWeather({kind:'showers'})`
được ghi nhận. Không giữ kết luận weather NO-GO cũ làm lý do dừng lần này;
không suy `kind` từ boolean. Chưa có test acceptance mới để chứng minh amendment.

## Kiểm chứng đã thực hiện

Bằng chứng ngoài repo: `/work/evidence/G5gcFU/`.

| Lệnh/kiểm tra | Kết quả | Evidence |
|---|---|---|
| SHA256SUMS của G5g-in | 13/13 khớp | `G5g-in_hashes.json` |
| SHA256SUMS của G5gc-in | 5/5 khớp | `G5gc-in_hashes.json` |
| `node /work/attach/G5g-in/check_contracts.mjs requires /work/repo` | 42/42, exit 0 | `requires.txt` |
| Cùng checker, mode `provides` | 0/7, exit 1 | `provides.txt` |
| Precondition, source hashes và attachment inventory | Như trên | `preconditions.json` |
| Lệnh checker và exit codes | Đã lưu | `check_exits.json` |

Node có sẵn v24.21.0 và `server/node_modules`; không có root node_modules.
Không có trở ngại dependency nào được dùng làm lý do STALL. Không chạy focused
G1–G4, full suites, A6 comparison, flag-off parity, waterbfs hoặc world diag:
đầu vào binding chưa đầy đủ và precondition đường dẫn chưa đạt nguyên văn.
Không nhận kết quả reference là nghiệm thu, không nhận zero-new-fail hoặc
7/7 Provides. Không có runtime default mới.

## Phần chưa bàn giao và điểm nối bắt buộc

Bốn runtime modules, G1–G4, taxi accept/rental, group-start rollback, ride
provider, solo wrapper và client dispatcher đều chưa triển khai. Không thay
`docs/G5gc_REPORT.md`, runbook hiện có, host.js, offers.js, weather_ctx.js,
rank.js hay các file thuộc upstream. Chỉ thêm báo cáo G5gcFU này.

**WEATHER_SAME_VALUE là handoff bắt buộc của I1b và I1f:** engine authority ctx
và transport `weatherOf` phải cùng dùng một giá trị `jobWeather`. I1b phải bind
qua service `quest3Authority.context(id)` mà API Jobs4 thực đọc; không truyền
`register(app,{context})` rồi coi option bị bỏ qua là binding đã hoạt động.
Amended test A5(ii) phải kiểm task `rain === true` và REAL offer modifiers chứa
`weatherModifiers.rain` của job row ở cả server và solo.

Để tiếp tục full package cần cung cấp G5gc.md/APPROACH_G5g.md và làm rõ đường
dẫn precondition host. Đây là thiếu đầu vào công việc, không phải xin duyệt
triển khai lại. Chưa có bằng chứng nghiệm thu chức năng, full-suite hoặc GPU.

STATUS: NO-GO: STALL — thiếu G5gc.md/APPROACH_G5g.md và server host.js không tồn tại tại đường dẫn precondition; FULL G5g chưa bàn giao.
