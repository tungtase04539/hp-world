# C1b — reconnect khi nhập môn online

Nền: `87fa27d0`, nhánh `d-t11`. Không push/phát hành; không đo hiệu năng.

## Nguyên nhân và tái hiện nhanh

Bằng chứng Pha C: `C:/Users/Admin/hp-world-work/phaseC/journey/auto/browser_online_full-human-full.json`: T0–T10 đạt, T11 reconnect thành công, finish 409 rồi cancel; chưa tốt nghiệp/cấp đồ. Bản cũ không trả mã lỗi HTTP vì `tutorial3_ride.fail` chỉ gắn `status`, trong khi router đọc `code`.

Đây là cảnh xe nhập môn, không phải ghế xe mạng. Biên nhận sống trên cùng Session qua RESUME; test transport thật xác nhận không mất biên nhận. Lỗi có thể tái hiện bằng dịch chuyển vật lý nhỏ ở client: cảnh xe ẩn mesh giao thông nhưng vẫn chạy `updatePlayerOnFoot → resolveAll → pushOut` trên người thật ở điểm đón. Gateway chỉ nhận heartbeat WALK cách điểm đón ≤0,5 m. Khi người ẩn bị đẩy quá ngưỡng, STATE bị bỏ; sau 2 giây finish không còn STATE mới và trả 409. Client cũ hủy ngay biên nhận khi finish lỗi.

`server/test/c1b_resume.test.js` chạy máy chủ/PGlite, HTTP và WebSocket thật ở 9743/9744, tăng đồng hồ fixture thay vì đợi 75 giây. Với cả T11 và T13: start → terminate socket → RESUME giữ nguyên Session/rideId → gửi STATE lệch 0,7 m → finish trả `409 ride_wrong_origin` → heartbeat tại điểm đón → finish thành công → replay cùng kết quả, epoch không tăng lần hai. Đây là tái hiện có kiểm soát cơ chế lỗi; nhật ký Pha C không lưu mã lỗi gốc nên không thể truy ngược riêng lần 409 đó từ JSON.

## Sửa

- Máy chủ trả `origin` đã kiểm trong biên nhận và mã lỗi công khai có giới hạn; giữ nguyên vị trí đích cố định, thời lượng tối thiểu, kiểm STATE mới, corrEpoch, phiên, tuổi/giờ chơi và giới hạn tốc độ gọi.
- Client neo người thật về `origin` của máy chủ; ngừng vật lý đi bộ/xe trong cảnh nhập môn, vẫn chạy net/CORRECT/heartbeat bình thường.
- Lỗi transport/CAPS, 429, 5xx, phiên tạm chưa sẵn sàng hoặc finish sớm được thử lại cùng rideId trong thời hạn cảnh. Phản hồi thất lạc sau commit dùng lại biên nhận hoàn tất; lỗi bất biến vẫn hủy/thoát cảnh. Không cấp lương/đồ từ API xe.
- F-C1b soát sửa: server tách `ride_state_pending` cho STATE cũ/correction pending; client retry mã này cùng action/rideId trong deadline cảnh hiện có. Điểm đón/mode sai vẫn lỗi terminal; không thay đổi kiểm chống gian lận hay hạn receipt.

## Kiểm chứng

- Test client chạy khối điều phối vật lý thật cắt từ main.js, giả tác động collider 0,7 m: cảnh bảo vệ không gọi vật lý, thoát cảnh gọi lại bình thường.
- Test hàm finish thật: CAPS chưa sẵn sàng → phản hồi commit thất lạc → retry thành công, không cancel và chỉ một lần di chuyển.
- Test engine nhập môn khôi phục engine/context sau **mọi** T0–T13, gửi lại event cũ, kiểm tiến độ không nhảy thêm và có đúng bốn entitlement cuối.
- Test Shipper T10 qua mất kết nối tại điểm lấy kiện, giữa tuyến, điểm giao; từ chối hoàn tất khi limbo, giữ đơn accepted, trả lương đúng một lần.
- Test tập trung: 15/15; integration transport: 1/1 (cả T11/T13); Shipper reconnect: 1/1; practice UI: 1/1.
- `cd server && npm test`: 672 test, 669 pass, 2 skip, **chỉ SO-9 fail** (`bao-ve-bi-mat.ps1` thiếu cơ chế giữ cửa sổ). Không sửa ngoại lệ SO-9. Nhật ký đầy đủ ngoài Git: `C:/Users/Admin/hp-world-work/phaseD/c1b-evidence/server-test.log`.
- Lượt trình duyệt đầy đủ: **BLOCKED trước T0 tại gpulock dGPU**, chưa chạy được Chrome; không có kết quả T0–T13 mới, không xác nhận online PASS. Đã chạy lệnh `HPW_GPU=dgpu node tools/qa/gpulock.mjs run --gpu dgpu -- node tools/qa/c1b/probe.mjs` và chờ hơn 30 phút. Tới 03:17 ngày 25/10/2026 (UTC+7), khóa vẫn thuộc PID 70124: `tools/qa/d13_final.sh`, owner timestamp `2026-10-24T19:37:30.518Z`. Tiến trình chủ khóa còn sống, nên không vượt khóa hay tắt việc khác. Theo nhánh “hoặc báo rõ chặng nghẽn” của việc giao, dừng riêng waiter C1b PID 36444 lúc 03:17. Harness đã chuẩn bị để chạy lại khi GPU rảnh; đây là khoảng trống kiểm chứng còn lại.

## Trình duyệt và đầu vào

Harness: `tools/qa/c1b/`, chuyển từ harness Pha C, chỉ cổng 9740 (HTTP), 9741 (game), 9742 (admin). Mọi Chrome dùng gpulock, `HPW_GPU=dgpu`. Chạy đầy đủ bằng `node tools/qa/gpulock.mjs run --gpu dgpu -- bash tools/qa/c1b/run.sh`.

Đầu ra lớn ngoài Git: `C:/Users/Admin/hp-world-work/phaseD/c1b-evidence/`. Test đầy đủ dùng input joystick/collider thật, không ghi vị trí/complete/skip; cố ý ngắt kết nối sau T4, lúc đơn Shipper đang dở và trong cả T11/T13. Đồ và tiền được đối chiếu trực tiếp DB. Dependencies cục bộ được `npm ci`; herokit keep khôi phục từ HEAD, GLB lấy từ worktree Pha C cùng ASSETS_SHA `f61725749d67c352b62bc02e674064be9f69eaac`, không commit asset.

Cuối việc: waiter C1b đã tắt; không có Chrome C1b được mở, không có listener ở 9740–9749, không có runner probe/browser C1b còn chạy. Các máy chủ integration được `app.stop()` trong finally. Không tác động tiến trình/khóa của công việc khác. Kết quả tóm tắt máy đọc được: `phaseD/C1B_VALIDATION.json`.

## F-C1b-online-t11 — lượt sửa sau soát duy nhất

Đã sửa HIGH finish ngay sau RESUME/CAPS khi chưa có WALK mới: trả `409 ride_state_pending`, giữ receipt và retry cùng action/rideId trong deadline hiện có. Không đổi điều kiện chấp nhận STATE hay kiểm vị trí/mode/epoch/phiên/thời lượng. Mã `ride_wrong_origin` vẫn là lỗi terminal.

Hồi quy không GPU: 30/30 đạt (`tests/tutorial3_ride.test.mjs`, practice hint, server tutorial3 ride/world, jobs3 và c1b_resume). Bổ sung cả T11/T13 × finish/skip với finish client thật nối service thật; STATE cũ → correction pending → heartbeat mới → hoàn tất một lần, không cancel; giữ action ban đầu. Transport thật kiểm thêm RESUME lần hai sát finish, chưa gửi heartbeat. Test âm kiểm mode sai và receipt hết hạn vẫn từ chối. Syntax hai module sửa và `git diff --check` đạt.

NOTE online đầy đủ chưa khắc phục được: đã thử `bash C:/Users/Admin/hp-world-work/phaseD/c1b-evidence/review_fix_online.sh` với `HPW_GPU=dgpu`, gọi `acquireGpu` trước khi import harness và hết hạn chờ khóa. Chủ khóa còn sống PID115796, `tools/qa/horizon.sh`, owner timestamp `2026-10-24T22:39:15.007Z`. Không mở Chrome/server, không vượt khóa hay tắt tiến trình khác. Vì vậy chưa có online T0–T13 hay đối chiếu DB thưởng qua trình duyệt mới; không ghi online PASS. Harness vẫn chỉ dùng 9740–9742, transport test 9743–9744. Log lần sửa: `focused-fix.log`, `server-test-fix.log`, `online-fix-attempt.log` trong thư mục bằng chứng ngoài Git.

Kết quả cuối lần sửa: `cd server && npm test`: 673 bài, 670 pass, 2 skip, chỉ SO-9 fail (`bao-ve-bi-mat.ps1` thiếu giữ cửa sổ); exit 1 đúng ngoại lệ đề gốc. Bộ tập trung 30/30 pass. Sau khi xong không còn listener 9740–9749, Chrome/server/waiter C1b; không tác động tiến trình khác.
