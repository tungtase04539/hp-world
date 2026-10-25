# LD-QUEUE — hàng chờ và khôi phục phiên

BASE cố định: `4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481` (`tonghop`, 25/10/2026).
Không đổi capacity, endpoint, schema, Auth/captcha, tài khoản thật hoặc cấu hình production.

## Hành vi

- Giữ hàng chờ hiện có: một entry/tài khoản, một reservation/tài khoản, vé 60 giây, lease polling 30 giây. Chỉ đầu hàng nhận chỗ mới; thứ tự request HTTP đồng thời do server quyết. Đầu hàng ngừng poll sẽ giữ lượt tối đa 30 giây, kể cả khi còn chỗ trống.
- Gia hạn reservation còn hiệu lực không bị xếp sau người đang đợi. Vé cũ còn hợp lệ vẫn có thể HELLO; khi session đã tồn tại, reservation mới của cùng tài khoản được bỏ khỏi phép tính capacity để không đếm một người hai lần. Vẫn giữ chỗ trong lúc gateway đang tải người chơi.
- Live/resumable session dùng đường reconnect hiện có và không bị ép cuối hàng, kể cả L4. L4 chặn phiên mới và giữ thứ tự hàng; không bypass chính sách bảo trì, tuổi, thời gian chơi hoặc quyền khác.
- Panel dùng `pc-kit`, `pc-panel`, `pc-btn`, status đọc được qua trình đọc màn hình, nút HTML dùng keyboard/touch. Có vị trí, ETA ghi rõ **ước lượng**, khoảng retry, trạng thái chưa online; có thông báo hết chỗ, bảo trì/tạm không phục vụ, giới hạn tần suất và lỗi mạng.
- Dừng chờ gọi `goSolo()` và luồng bắt đầu sẵn có. Timer join/WELCOME/khám phá/link cũ được dọn, request join đang bay bị abort; kết quả cũ không được mở WS. WELCOME/status/needTicket cũ không đưa solo về online; thông báo chính sách (hết giờ, xoá tài khoản) vẫn được xử lý. Không phát WELCOME hoặc tự coi đã online.
- `Retry-After` nhận số giây hoặc HTTP date; chọn giá trị lớn hơn giữa header/body. Retry hàng chờ bình thường là 5 giây + jitter tối đa 250ms, request HTTP timeout 10 giây. Không kẹp chỉ thị server xuống 30 giây, không tràn timer thành vòng lặp nhanh khi server yêu cầu đợi rất lâu.

## Các giới hạn API phải giữ rõ

`/v1/join` chỉ trả `{queue:{position,etaS,retryAfterS}}`; không có lý do L4 riêng trong schema này. UI gọi chung là hết chỗ; không bịa rằng biết đang L4 hay khi nào bảo trì xong. 503 được ghi là bảo trì **hoặc tạm không phục vụ** vì một số 503 không phải bảo trì.

Không có endpoint huỷ queue. Dừng poll sẽ nhường entry khi lease 30 giây hết; reservation đã cấp mà chưa dùng hết hạn theo vé 60 giây. Không hứa nhường chỗ ngay lập tức. Hai tab còn poll thì entry tài khoản vẫn còn; một tab dừng không huỷ tab kia.

Server có thể yêu cầu `Retry-After >= 20s`; UI cảnh báo khả năng hết lease. Mạng chậm, HTTP refresh/401 và tab nền bị throttling có thể khiến quá 30 giây. Khi rate limit yêu cầu đợi lâu hơn lease, ưu tiên tôn trọng rate limit, không spam để giữ vị trí và không hứa giữ lượt vô hạn.

Không thay tiến độ/tiền/thưởng khi reconnect. Các probe so sánh wallet, progress, jobs, entitlements, onboarding trong DB disposable; không tự thưởng thay thế nhiệm vụ và không ghi vào quest/Hội.

## Kiểm thử có thể chạy lại

```powershell
node --test --test-concurrency=1 tests/ld_queue_unit.test.mjs tests/ld_queue_server.test.mjs tests/ld_queue_frontage.test.mjs
node --import ./tests/net/register.mjs --test tests/ld_queue_client.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/*.test.mjs
node --test tests/pages/*.test.mjs tests/wave7*.test.mjs
node --test --test-concurrency=1 server/test/core_session.test.js server/test/fix1_regress.test.js server/test/fix_r1.test.js server/test/operations.test.js server/test/clubs.test.js
node tools/qa/gpulock.mjs run -- bash tools/qa/ld_queue.sh browser
node tools/qa/gpulock.mjs run -- bash tools/qa/ld_queue.sh diag
```

Browser probe dùng ba client với module net/session/worker thật và PGlite in-memory, cổng loopback 9940–9942. Đây là harness kết nối/UI, không dựng ba thành phố và không chứng nhận đồ hoạ/perf. Đường keyboard, touch, hai tab, ngắt/nối, rời hàng và nhận chỗ có ảnh/log riêng. Diag lite/full bổ sung kiểm game thật và ghi tier/GPU. Các helper server hiện có dùng port ephemeral khi chạy unit/integration, không tác động server đang vận hành.

Artifact, log và báo cáo cuối ở `C:/Users/Admin/hp-world-work/phaseD/ld/evidence-queue/` và `C:/Users/Admin/hp-world-work/phaseD/ld/LD_QUEUE_REPORT.md`, ngoài Git. Kết quả và lỗi BASE ghi ở báo cáo, không suy từ tên test hoặc miễn SO-9 mặc định.

Lượt kiểm ngày 25/10: test riêng server/unit/frontage 8/8, client cùng hồi quy liên quan và playtime 20/20; Pages/wave7 79 pass, 0 fail, 1 skip thiếu audit sparse (BASE cùng kết quả); server liên quan 64 pass, 1 fail SO-9 tái hiện trên BASE. Browser ba client đạt cả bốn bước, 0 JS; diag lite/full 0 JS trên AMD Radeon 890M, tier1/3. Toàn bộ net có một lượt421/421 sau khi đóng browser riêng, nhưng lượt sau lại420/421 vì ngưỡng roadprobe; các lượt trước cũng có dao động heap sampling. Chưa nhận đạt cổng perf. Toàn bộ số lần được ghi ở báo cáo, không nới cổng hoặc nhận perf khi thiếu quiet window.

## Nhiệm vụ và Hội

`ld_queue_frontage.test.mjs` đọc catalog thật, kiểm điều kiện không đòi mặt tiền thuê, lấp toàn bộ mặt tiền trong DB disposable, xác nhận `front_taken`, rồi gọi API truyện/catalog/nghề và tạo nhóm hai người qua service hiện có với friendship fixture. Không thay quyền/quỹ/Hội. Kiểm này chứng minh API vẫn dùng được; không thay chơi thật hết sáu chương, hoàn thành một nghề hoặc kiểm Nhóm/Hội/mic nhiều thiết bị ở C2.

## Chốt CCU sau C2

1. Ghim commit bản gộp cuối, cấu hình staging, phần cứng/GPU, transport, DB pool và dữ liệu thử; không suy số đo từ nhánh job.
2. C2 chạy tải trên server staging/disposable, gồm burst, reconnect và soak; ghi CCU thực, live+resumable, reserved, hàng chờ, tick lateness/p95/p99, CPU/RAM, DB latency/error, WS rớt và thời gian phục hồi. Dùng cổng/ngưỡng đã chốt; không nới test/perf.
3. Chọn capacity dưới mức tải bền vững đã đo với khoảng dự phòng được owner chấp nhận. Cấu hình staging nhỏ 2/3 chỉ dùng kiểm đúng, mặc định 1.200 trong mã và 500 trong compose/tài liệu cũ đều **không** là chứng nhận số mở demo.
4. Người vận hành ghi giá trị và bằng chứng vào cấu hình triển khai theo quy trình D3, kiểm bảo trì/429/503/khôi phục và backup trước khi mở. Job này không đổi cloud/production. Chưa có số đo cuối thì chưa có capacity mở demo.
5. Owner quyết định mở sau các cổng C2 và chơi thử; gói này không đánh dấu demo ready. Rollback mã bằng revert commit gói trước phát hành, không có migration cần quay lui.

Người gộp chép mảnh `docs/knowledge/10/LD_QUEUE.md` vào `KNOWLEDGE.md §10` trong commit tích hợp, giữ nguyên nhật ký gói khác.

## F-LD-QUEUE review fixes (2026-10-25)

On pagehide, save online intent only for BFCache restoration and clean up networking. On pageshow.persisted, request a fresh ticket once through existing admission/reconnect. Explicit solo stays solo. Retire the old worker without consuming its load-failure budget; stale join results cannot clear the new request's busy flag. Listener regressions cover queued/live, repeated restoration, explicit solo, ordinary navigation, abort and late results. These use DOM/Worker/fetch stubs, not a real browser BFCache certification.

The net performance gate remains OPEN: delivery SHA 93dbf760 had 420 pass / 1 fail at nametags (126.8 B/frame total, 79.6 nametags; limits 64/16). Earlier green runs do not certify delivery or C2. The fix run and its baseline both fail roadprobe timing. Owner must recheck in a quiet window and fix rendering if reproduced. This queue patch changes neither renderer nor thresholds. See phaseD/REVIEW_LD-QUEUE.md and phaseD/ld/evidence-queue/fix-*.log for exact results and remaining GPU checks.
