# SEC-AUDIT — các tính năng mở thêm

Ngày 25/10/2026. Nhánh `d-sec-audit`, gốc `tonghop`. Chỉ đọc mã/dữ liệu và chạy Node; không mở trình duyệt/GPU, không push/phát hành. Báo cáo dùng số dòng của cây đã vá. Không phát hiện BLOCKER. Một HIGH đã sửa; các mục MEDIUM dưới đây để chủ dự án xếp lịch.

## HIGH đã sửa

**SEC-H1 — chat Hội bỏ qua kiểm số liên hệ chia nhiều tin.** `server/src/game/clubs.js:262`, `server/src/api/clubs.js:90`. Trước sửa, người có quyền chat gửi `09123`, đợi 3 giây rồi gửi `45678`; từng mảnh đều qua `analyzeChat` và được đưa vào hộp chat Hội. Hội cho phép tài khoản 16–17, nên người lớn có thể dùng đường này để chuyển số liên hệ cho trẻ vị thành niên. Bộ lọc chat chính đã có quy tắc chặn cùng kịch bản tại `server/src/chat/index.js:760`, nhưng đường Hội không gọi nó.

Tự phản bác: không phải gửi số hoàn chỉnh (đã bị chặn); không cần sửa tuổi, nâng quyền hay bỏ giới hạn HTTP. Bộ lọc từng tin không nhận ra hai nửa số, đã xác nhận test hồi quy trượt trên mã HEAD trước vá (`regression-before.log`: Missing expected rejection). Không diễn giải đây là lỗ chuyển tiền.

Sửa: giữ tối đa 4 mảnh số trong cửa sổ 60 giây theo tài khoản, kiểm các hậu tố ghép với mảnh mới trước khi cấp receipt. Giới hạn 20.000 tài khoản trong RAM, đầy thì đóng đường gửi mảnh số; xoá cache khi erase. Chỉ giữ chữ số/thời điểm, không lưu nội dung chat vào DB. Receipt cũ không thêm mảnh lần nữa. Không thay cơ chế delivery/shadow hiện có. Cửa sổ và bộ nhận diện số dùng chính hàm chung của chat chính. Thử lại cùng requestId, requestId mới và chèn khoảng trắng đều bị từ chối; hết cửa sổ thì mảnh rời lại hợp lệ.

Giới hạn bản vá: cache sống theo tiến trình, như chat chính; restart/multi-instance hoặc chia số qua nhiều loại kênh chưa có bộ đệm chung. Đây là chống lách bộ lọc trong một phiên, không phải bằng chứng đã loại mọi cách chia sẻ liên hệ. Chưa thay toàn bộ chat Hội bằng chat chính vì cần giữ đúng kênh và bằng chứng riêng Hội.

## Lỗi thật còn lại

| Mã / mức | Vị trí và kịch bản | Tự phản bác / giới hạn tác động | Đề xuất |
|---|---|---|---|
| SEC-M1 / MEDIUM | `server/src/api/feedback_image.js:34`: token hợp lệ còn hạn của tài khoản đã xoá/bị khoá vẫn được chấp nhận; nhánh local ghi ảnh tại dòng 55, không đọc status tài khoản. Probe trả `inactiveAccountUploadAccepted:true, accountStatusChecks:0, files:1`. | JWT verify chỉ kiểm chữ ký/hạn, không kiểm status (`server/src/api/auth.js`, hàm verifyAccess). Nhánh private Storage kiểm active ở `private_images.js:16` nên không ghi thành công blob cho tombstone; ảnh đã có giới hạn 2 MiB, decoder, hạn mức và 5 lượt/giờ. Không có đường đọc công khai. Mức vừa vì tác động là lưu dữ liệu/tiêu tài nguyên sai quyền, không đọc ảnh người khác. | Kiểm active trước decode và giữ khóa tài khoản đến khi ghi; nhánh local cần sổ sở hữu/xoá ảnh. |
| SEC-M2 / MEDIUM | `server/src/api/life2.js:13`: LIFE2 lấy giờ tăng tốc `worldclock.dayT()*24` mặc dù mặc định hiển thị giờ VN. Tại `2026-10-25T05:00:00Z`, giờ VN 12 nhưng LIFE2 21: có thể lấy dấu `tam_bac_night` ban trưa; diều cũng mở sai cửa sổ. | Giờ do máy chủ tính, sửa giờ client không giúp; không ảnh hưởng trần tiền câu cá (SQL ngày VN), nhập môn hoặc thể dục LIFE1. Không có nhân tiền từ dấu ảnh. | Dùng `vnHour(Date.now())` cho các điều kiện lịch VN; giờ tăng tốc chỉ phục vụ hình ảnh/chế độ riêng. |
| SEC-M3 / MEDIUM | `server/src/game/life.js:67,99`: hai tài khoản đứng tại bàn cờ, join rồi một bên resign; lặp join/resign bằng requestId mới tăng `garden_chess` mà không đi một nước. Probe đạt value=3 trong 0 ms đồng hồ giả. | Resign là hành vi hợp lệ, không phải nước đi trái luật. Hiện chỉ tăng bộ đếm thành tích, probe walletEntries=0; không khẳng định kiếm tiền. | Thành tích chỉ cấp cho ván đạt số nước/thời lượng tối thiểu; hạn mức theo cặp/ngày nếu thành tích có giá trị đổi thưởng. |

## Phạm vi đã rà và các nghi vấn bị bác bỏ

| Luồng | Bằng chứng / kết luận giới hạn |
|---|---|
| Nhà, nội thất, phân phòng | `game/homes.js:12` kiểm khoá/chặn hai chiều/quyền bạn/Hội; `:88` khoá tài khoản theo thứ tự, `:96` kiểm sức chứa; layout kiểm sở hữu và revision. Settings xoá lease khách, kick thu hồi invite. Poll không tự tạo lại presence đã xoá. Chưa thấy cách khách sửa nhà/chui nhà khoá. Không có hệ chia phòng mới độc lập ngoài homes trong cây này. |
| Quán: giá, tiền, kho | `game/quan.js:20` whitelist payload; `:28` khoá cả mua/bán theo thứ tự; `:55,84` ledger cùng transaction, giá từ dish chung; stock/ingredients không nhận từ client; NPC 30 giây và trần ngày VN `:64–68`. Test quan hiện có kiểm giá giả, replay/concurrent, hết tiền, lease, xoá tài khoản. Không kết luận chuyển tiền P2P có hạn mức theo nguồn tiền: quán cho phép người mua trả bằng số dư hợp lệ. |
| Câu cá | `game/life2.js:22` khoá account; `:47` máy chủ chọn bite sau 3–6 giây, reel xoá cast; `:62` trần bán 12.000/ngày VN dưới cùng khóa. Test mới bắn 3 lệnh bán đồng thời ở sát trần: đúng một thành công, hai daily_cap, replay không thêm tiền/kho; giá/amount/day/hour giả không thay quyết định. Reel sớm với now giả không được cá. |
| Cờ tướng | `life.js:63–69` xác định ghế/lượt và gọi `shared/xiangqi.js:31,45` kiểm luật, tự chiếu, chân mã, màn pháo, đồng hồ máy chủ. Client không gửi bàn cờ/kết quả. Collusion thành tích là SEC-M3, không phải thiếu kiểm nước đi. |
| Đá cầu / thể dục | `life.js:72–83` kiểm thành viên, cửa sổ 1.600±240 ms, nhịp tối thiểu 650 ms, giờ sáng máy chủ; đi bộ quan sát accepted movement/epoch và thời lượng tối thiểu. Thưởng hiện là achievement, không ghi ledger. Script gửi đúng nhịp vẫn có thể tự động hoá; đây không phải lỗi tin timestamp client. |
| Hàng chờ CCU | `queue.js:46–69` FIFO, mỗi account một reservation, TTL; `api/join.js:137–152` không await giữa kiểm chỗ và reserve; gateway kiểm lại capacity tại `:509`, ticket HMAC dùng một lần. Vé cũ còn hạn của cùng tài khoản không thể tạo thêm phiên vì takeover. Không thấy vượt CCU qua bắn join song song. |
| Góp ý / ảnh | `feedback_image.js:12–23` raster signature, 16 triệu pixel, rotate/resize/reencode PNG; tên ngẫu nhiên, private admin route. Không thấy path traversal/SVG active content/URL fetch. `demo_feedback.js:39` chỉ kiểm JPEG prefix của screenshot base64, nhưng dữ liệu không thành HTML công khai; không gọi đây là RCE. Status upload là SEC-M1. |
| Giờ VN / thưởng | `game/gateway.js:96` authority cấp vnHour máy chủ; nhập môn/quest không tin client hour. LIFE1 dùng vnHour; wallet/câu cá/quán dùng ngày VN. Ngoại lệ thực tế là SEC-M2. |
| Hội / ví / sổ cái | Vai trò được đọc DB dưới khóa, target lock sắp thứ tự; donate chỉ tiền kiếm từ job/quest; mutation và ledger cùng transaction. `quest3_store.js:35` kiểm số nguyên, giới hạn số dư và idempotency. Không tìm thấy số âm/NaN làm tăng ví hoặc replay rút/cấp đôi. Chat H1 đã sửa; hiện diện roster cần làm rõ chính sách như ghi ở hàng danh bạ. |
| Gói nhập môn | `quest3_store.js:195–206` khóa account, revision, starter_granted_at chỉ cấp lần đầu, entitlement ON CONFLICT; `quest3_engine.js:327` skip là đường sản phẩm có chủ ý. Không coi skip hợp lệ là exploit. |
| Điện thoại / danh bạ | `social/friends.js:814–831` chỉ danh sách của chính mình, không trả tuổi/UUID/token/điện thoại; khu dưới 16 luôn null, show_online/show_area được kiểm. Dữ liệu danh bạ client tự sửa không đổi quan hệ máy chủ. Roster Hội hiện trả online/active_at dù showOnline=false (`api/clubs.js:65`); DOT1_SPEC §2 mô tả cờ cho bạn bè, chưa chốt phạm vi Hội nên ghi là điểm cần làm rõ chính sách, không tính lỗi bảo mật đã xác nhận. |
| Chat / mic theo tuổi | Homes gọi chat.handle, audience lọc readFree/preset/block. Voice `game/voice.js:11,32,54` full account, 16+, trust, cùng phía tuổi 18, block và quan hệ; private mic Hội SFU-only và linked identity. `:161,199` kiểm lại thành viên mỗi 5 giây, thu hồi track, nên nghi vấn nghe vô hạn sau kick bị bác. Đây là độ trễ thu hồi hữu hạn, không khẳng định tức thời. |

## Kiểm chứng

Evidence trong `phaseD/more/evidence/`. Không nới ngưỡng hay skip để làm xanh.

- `node --check`: **113/113 tệp đạt** trong server game/API/social/chat, shared và test mới (`syntax.log`).
- `node --test --test-concurrency=1 server/test/sec_audit.test.js`: **2/2 đạt** (`sec-regression.log`). Nhóm Hội hiện có + test H1 đạt **15/15** trước khi thêm ca câu cá (`sec-target.log`).
- Test H1 chạy với nội dung `git show HEAD:server/src/game/clubs.js` trong bản sao module tạm: **trượt đúng Missing expected rejection**, mã làm việc không bị thay (`regression-before.log`). Các tệp bản sao đã dọn.
- `tests/pages` + `wave7_*`: **80 bài, 79 đạt, 1 bỏ qua, 0 trượt**, exit 0 (`pages-wave7-retry.log`). Lượt đầu thiếu esbuild của worktree; đã nối `tools/qa/node_modules` có sẵn và chạy lại đầy đủ. Node_modules là junction bỏ qua Git, không thay lockfile/cài gói mới.
- `node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/net/*.test.mjs`: **435 bài, 431 đạt, 3 trượt, 1 bỏ qua** (`net.log`). Phải dùng loader của repo để ánh xạ three sang lib có sẵn; lượt gọi đầu thiếu loader không được tính là kết quả mã nguồn.
- Ba ca net trượt: nametag allocation, roadprobe trung bình 2,295 µs > 2 µs, D16 mô phỏng 40 xe kẹt >150 giây. Chạy riêng nametag + roadprobe: **18/19 đạt**, nametag xanh, roadprobe vẫn 2,871 µs (`net-retry.log`). Chạy riêng D16: vẫn **40 !== 0** (`d16-retry.log`). Tệp client/giao thông và các assertion hoàn toàn không sửa; D16 là lỗi thật ngoài phạm vi audit, cần giao gói traffic, không gọi toàn bộ net xanh.
- `server/npm test`: **755 bài, 751 đạt, 1 trượt, 3 bỏ qua**, exit 1 chỉ do **SO-9** đã được cho ngoại lệ (`server.log`, 1.462.768 ms). Ca SO-9 là kiểm script `server/ops/bao-ve-bi-mat.ps1` thiếu giữ cửa sổ, không sửa trong gói này. Hai test SEC-AUDIT cũng đạt trong bộ đầy đủ.

Các probe upload/giờ/cờ chỉ chạy fixture trong bộ nhớ/thư mục tạm, đã dọn sau chạy. Không đọc/gọi dịch vụ production. Không kiểm browser/live DB hoặc RLS PostgreSQL thật trong gói này; test máy chủ dùng PGlite trừ ca được cấu hình riêng.



Kết luận nghiệm thu: bản vá HIGH và test hồi quy đạt; cổng máy chủ đúng ngoại lệ SO-9, Pages/wave7 đạt. Cổng net chưa đạt do roadprobe/D16 nêu trên. Không coi các lỗi ngoài phạm vi là được miễn tự động; giữ trạng thái này để bên tích hợp quyết định. Một gói commit gồm bản vá, test, báo cáo/evidence và KNOWLEDGE §10.
