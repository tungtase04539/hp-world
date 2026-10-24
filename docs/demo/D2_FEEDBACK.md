# D2 — Góp ý, số liệu có đồng ý và kiểm duyệt demo Phố Cảng

Nhánh `d-feedback`, nền `dot3q`. Không bật cờ production, không triển khai.

## Người chơi

Nút **Góp ý / Báo lỗi** ở góc phải dùng chuột/cảm ứng. Góp ý lỗi/ý tưởng/khác gửi JPEG cạnh dài tối đa 640 px (chất lượng 0,55; hạ xuống 0,3 nếu vượt trần), vị trí/hướng nhìn, phiên bản, TIER/GPU, tối đa 50 dòng chẩn đoán và lỗi JS gần nhất. Ảnh lấy ngay sau lượt render, tránh canvas WebGL bị xoá. Nếu không chụp được, vẫn gửi được mô tả. Nhật ký chỉ lấy mã/sự kiện game và thông báo `[hp]`, không lấy đối tượng console hoặc nội dung chat/giọng. Error/unhandledrejection được giữ từ trước dựng thế giới, gửi mỗi 15 giây tối đa một nhóm lỗi, kèm số lần xuất hiện (trần 1000/batch). Máy chủ gom theo SHA256(phiên bản + thông điệp đã bỏ bí mật/query URL/SĐT).

Máy chủ cấu hình `DEMO_ZALO_URL`, `DEMO_DISCORD_URL` trong tệp cấu hình hiện hành. Mặc định trống; chỉ chấp nhận HTTPS không chứa thông tin đăng nhập. Chủ dự án điền URL thật sau; không hardcode nhóm.

Khảo sát 4 câu: hài lòng 1–5, thích nhất, khó chịu nhất, quay lại không. Mở từ nút Góp ý hoặc gợi ý sau 20 phút. Có Bỏ qua; tối đa một lần hiển thị/ngày trên trình duyệt, một kết quả/tài khoản/ngày Việt Nam được DB bảo đảm. Không chặn thoát trình duyệt.

**Góp ý → Cài đặt dữ liệu** luôn cho bật/tắt/xoá. Mặc định tắt, đồng ý được lưu phía máy chủ. Mỗi 15 giây lấy một vị trí + hướng; sự kiện nghề/nhiệm vụ/mount/kẹt có thời gian tương đối để xem lại thứ tự. Trường sự kiện chỉ theo allowlist; không nhận chat/voice hay payload tuỳ ý. Thu hồi đồng ý dừng/xoá bộ đệm và xoá toàn bộ phiên chi tiết phía máy chủ; giao dịch khoá hàng đồng ý chống batch đang bay. Không đồng ý vẫn giữ boot/economy/playtime tổng hợp tối thiểu vốn có, không ghi đường đi mới. Góp ý chủ động gửi có vị trí/ảnh như thông báo riêng tại nút gửi.

## API và DB

Migration `080_demo_feedback.sql`: consent, feedback, error groups, survey, sessions/events, voice evidence. Không sửa migration đã áp dụng. Tất cả API người chơi (trừ đọc config công khai) cần Bearer JWT, kiểm tra tài khoản active; tài khoản burst 12, thêm 1 lượt/5 giây; IP burst 60, thêm 2 lượt/giây (không tự miễn loopback). Tốc độ cho phép cả event và lỗi tự động mỗi 15 giây mà không tự chặn luồng bình thường; bộ nhớ limiter có trần. Request tối đa 180.000 byte, JPEG tối đa 140.000 ký tự, batch 1–30 sự kiện, phiên tối đa 5.000 sự kiện. Transport cho phép envelope 180 KB; route khác vẫn giữ giới hạn riêng mặc định.

- `GET config`, `GET/POST consent`, `POST feedback`, `POST errors`, `POST survey`, `POST events`, `POST voice-report`, `DELETE data` dưới `/v1/demo/`.
- `/admin/api/demo`: góp ý mới, lỗi phổ biến, khảo sát, cohort theo ngày **chơi đầu tiên**, D1/D3/D7 kèm cờ đủ ngày quan sát và người quay lại trong ngày; phiên gần nhất.
- `/admin/api/demo/feedback/:id`: đọc ảnh/chẩn đoán; POST `reviewed`/`resolved`, ghi `admin_audit`.
- `/admin/api/demo/replay/:uuid`: danh sách sự kiện theo thứ tự có thời gian; không tái dựng video.
- `/admin/api/demo/voice/:reportId`: từng đoạn giọng độc lập để nghe bằng chứng.

Các route quản trị đi qua router quản trị sẵn có: IP/Host, session/Bearer, same-origin, CSRF, CSP. Giao diện chỉ chèn chữ người chơi bằng textContent. Không gửi mã tài khoản trong cohort/khảo sát tổng hợp; chỉ quản trị mới xem được góp ý chi tiết.

Dữ liệu D2 giữ **30 ngày**, quét mỗi giờ; error group tính hạn từ lần đầu để nội dung không được kéo dài vô hạn do lặp lỗi. Xoá D2 giữ lựa chọn tắt, xoá feedback/survey/session; bằng chứng báo cáo đang mở là ngoại lệ, vẫn hết hạn 30 ngày. Xoá tài khoản gọi dọn D2 trước/sau tombstone để xử lý request đang bay. Chat thường/DM/bench trong cấu hình demo không ghi DB; nội dung chỉ được lưu trong snapshot báo cáo. Khi khởi động, dọn chat cũ không thuộc bằng chứng báo cáo. Bộ lọc tục/xúc phạm/SĐT/địa chỉ, báo cáo/chat context, đếm 3 người độc lập + IP trong 10 phút, khoá chat tạm, block/mute, cảnh cáo/khoá/gỡ và audit dùng hệ thống hiện hữu.

## Hợp đồng với các nhánh tích hợp

Nhánh nền chưa có transport mic Cloudflare Realtime hay tính năng mua bán mới. D2 cung cấp điểm nối, không tự bật mic hoặc mở cờ những nhánh đó:

- Khi nhận remote `MediaStream`: `gamehooks.emit('voice:remoteStream', { netId, stream })`; khi rời: `emit('voice:remoteLeave', netId)`. Phải là stream người chơi đã thực sự nghe được (đã áp dụng chặn/tắt tiếng/quyền tuổi), không bao giờ stream toàn phòng chưa lọc. Transport phải hiển thị thông báo có thể bị lưu khoảng 30 giây làm bằng chứng trước khi bắt đầu nói, và áp dụng chế tài mute vào mic.
- Người nghe bật riêng checkbox lưu bằng chứng trước. Tối đa 8 người, 6 đoạn độc lập × 5 giây/người, 16 kbps, chỉ RAM. Tắt xoá/stop recorder. Báo cáo mic trong menu người chơi gửi tối đa 90 KB nhị phân; server kiểm tra notice, header container, cùng kênh và gần 40 m. Có bằng chứng được lưu thì tính vào cùng ngưỡng 3 tài khoản/IP khác nhau trong 10 phút; khoá tạm và đưa lên hàng chờ. Một hàng đợi tuần tự dùng chung cho chat/mic chống khoá lặp. Chủ dự án nghe/duyệt trong hàng đợi hiện hữu. Không tuyên bố chống giả mạo bản ghi mic hoặc đã kiểm thử cuộc gọi thật.
- Nghề/nhiệm vụ đang có đã phát sự kiện sau thao tác thành công. Nhánh mua bán phát `emit('demo:trade', { id: '<mã danh mục>', action: 'buy'|'sell' })` sau máy chủ xác nhận; không truyền người bán/chat/ghi chú. Có thể phát `demo:job`, `demo:quest`, `demo:stuck` theo cùng mẫu. Giá trị id/action chỉ `[a-zA-Z0-9_.:-]{1,64}`.

## Kiểm chứng

`node --test server/test/demo_feedback.test.js tests/demo_feedback.test.mjs` kiểm tra đồng ý/thu hồi/quyền phiên, lọc payload, giới hạn ảnh, khảo sát, lỗi gom trùng, bằng chứng mic/quyền gần nhau, quản trị/audit, purge/xoá. Bench/DM regression xác nhận không lưu chat thường, nhưng context báo cáo vẫn dùng được.

GPU/Chrome chỉ chạy `node tools/qa/gpulock.mjs run --gpu <igpu|dgpu> -- bash tools/qa/demo_d2.sh`. Script dùng cổng 9662, trap tắt http.server; các công cụ đóng Chrome trong finally. Full/lite diag và UI desktop/mobile riêng, không đo cổng hiệu năng toàn game. Cần materialize GLB từ đúng `ASSETS_SHA` vào assets/assets_lite trước QA worktree (không commit GLB).

Kết quả tại D2: 10/10 kiểm thử mới, 18/18 kiểm thử kiểm duyệt; full TIER 3 + lite TIER 1 trên AMD Radeon 890M đều 0 lỗi JS. UI desktop/mobile, gửi JPEG, đồng ý dữ liệu, bỏ qua khảo sát và ghi âm tổng hợp bằng MediaRecorder đạt 0 lỗi JS. Không cần quyền mic thật cho kiểm thử âm tổng hợp. Chưa có transport Realtime ở nhánh nền để xác minh cuộc gọi thật.

Toàn bộ `server/npm test`: 641 pass, 1 skip PostgreSQL do thiếu TEST_DB_URL, chỉ SO-9 ở `sua-docker.ps1` lỗi (ngoại lệ được phép). Tests/pages + wave7 + client D2 kiểm bản commit: 73 pass, 1 skip audit tuỳ chọn, 0 fail. Không thay đổi cờ production hay gỡ cờ cấm phát hành.
