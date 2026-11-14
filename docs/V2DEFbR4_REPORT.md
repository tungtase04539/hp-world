# V2DEFbR4 — ghim định danh thiết bị và đo lại các cổng

V2DEFbR4_FIX: IDENTITY P HARNESS P

BASE: `9026611b737af0f07e4dbb71a7f91795c9ff3b6f`. Nhánh: `mac/V2DEFbR4`. V2_DEFAULT giữ `false`. Báo cáo này đang ghi nhận triển khai; các cổng browser chưa hoàn tất và chưa cho phép GO.

Định danh NPC của thiết bị được chốt theo HUD ở lần đọc đầu (nullish dùng `solo`), riêng cho mỗi game. Đăng ký khách trước goOnline không còn thay namespace biên nhận hoặc tạo generation mới. Authority server vẫn dùng economy account và mất authority/abort/dispose vẫn thu hồi owner. boot.js giữ nguyên byte.

V2FIX4 đổi kỳ vọng regeneration/remount sang continuity. NX146/148 giữ ca HUD/terminal legacy v2=0 và thêm ca enabled-device, còn NX150 kiểm cả continuity qua readiness/content/snapshot/active và mất authority server thật. Regression mới tự nạp register trước dynamic imports, kiểm biên nhận thật, adapter/client/goals, mounts=1, starts=1/stops=0/resets=0/npcStops=0, ID ban đầu không hợp lệ và callback trễ.

Harness mới bọc setupView/measure nguyên byte. Một deadline 90 giây bao gồm setup và render; drain landmark/assets/LOD/horizon, ba mẫu render ổn định trải ít nhất một giây, so lại chữ ký cuối. Trace context GL ghi key thật dùng trong main/shadow/post và instancing; key cache không dùng vẫn được lưu riêng. T0 bỏ toàn bộ hook trước CDP pre/enable/collectGarbage/post, so chữ ký không render và giữ ngưỡng cặp 64 MiB bao gồm biên.

Kiểm hiện có: 34/34 test mới plain và preload; 790/790 danh sách merge trước khi bổ sung ba ca fake cuối; BASE-red plain/preload thoát 1 với `guest-x !== solo`, H identity thoát 0. Selector FULL vì fixture có >40 consumer; đang chạy fallback dùng exports nguyên bản theo từng tệp, union tests.txt và giữ Darwin quarantine/slot/fixed-port/concurrency=1. Không chạy full suite. Brand grep và kiểm cú pháp/diff đã chạy; kết quả cuối sẽ được ghi sau capture.

## V2DEFbR4 (2026-11-14)

HUD tài khoản đăng nhập không phải owner biên nhận thiết bị. Phải chốt identity ngay ở lần đọc đầu, rồi kiểm continuity và mất authority như hai sự kiện khác nhau. Shader dùng trong draw phải được đo theo view sau khi LOD/horizon ổn định; heap cần cùng thứ tự CDP GC cho mọi control/candidate.

Evidence: `/Users/macstudio/hp-world-work/jobs-out/V2DEFbR4`. Không push/deploy, không claim GPU native/iOS/release hoặc owner approval. Chưa có incidental edit.

V2DEFbR_GATES: STATIC F G1 F G2 F COST_T0 F COST_T1 F COST_T3 F SERVER F PROGRESS F G4 F TESTS F CLEAN F
STATUS: NO-GO: capture/regression/final cleanup pending
