# FIX-CONTENT — 26/10/2026

Nhánh `fix-content`, nền tonghop đã gộp C2-A/B/C. Không sửa lời truyện chính, máy chủ, tài sản, push hoặc deploy; không đo hiệu năng. Không tạo tác tử con.

Ba gói sản phẩm: **`0b47758a`** (tuổi giao diện), **`5416a535`** (cẩm nang/pháp lý QA), **`dec2f040`** (toàn bộ hàng Nhà/Bản đồ/Quán/coach/mobile bên dưới). Mỗi gói cập nhật KNOWLEDGE §10.

## Lỗi và bàn giao

| Lỗi | Kết quả / commit / kiểm chứng | Còn mở / người làm |
|---|---|---|
| C2-C: cửa online chấp nhận năm sinh hiện tại trừ 16 khi chưa biết ngày sinh | `0b47758a`: dùng `ageBandFromYear` hiện có, max năm hiện tại trừ 17. Browser VI/EN tái hiện trước sửa (exchangeCalls=1 thay vì 0), sau sửa chặn cohort chưa chắc đủ tuổi và cho cohort đủ tuổi đi tiếp. 14 test brand/solo đạt. | **Phía API vẫn mở, FIX-SERVER**: `server/src/api/operations.js:ageFromYear` còn dùng tuổi theo hiệu hai năm; giao diện không thay thế authority phía server. Không sửa chồng phạm vi máy chủ. |
| C2-C: màn Nhà còn VI ở EN và lỗi có thể hiện mã thô | Dịch màn Nhà, quyền khách, nội thất, điều khiển trong nhà và lỗi theo ngôn ngữ hiện tại; dùng tên nội thất EN. Browser kiểm heading/actions EN. | Không chứng nhận mọi đường lỗi online cần tài khoản thật. |
| C2-C: bản đồ còn VI ở nút cách đi, kết quả tìm, chỉ dẫn, thông báo | Dịch UI/accessibility, nhãn cách đi, Directions/Pin, chỉ dẫn rẽ và thông báo đến nơi; danh sách tìm đọc ngôn ngữ hiện tại. Tên địa danh Việt giữ nguyên. Browser thêm assertion nhãn Walk/Motorbike/Boat. | Không đổi tọa độ hoặc thuật toán tuyến. |
| C2-C: hai câu Quán và gợi ý cảm ứng còn VI ở EN | Dịch lỗi lưu giao dịch, nút vào quán người khác, hướng dẫn xoay màn và hậu tố Tap. | Chưa tuyên bố toàn bộ game không còn chữ VI ở EN. |
| Mobile: gợi ý bài đi bộ che đầu điện thoại | Ảnh thật phát hiện thêm sau lượt đầu. Gợi ý ngoài phố tạm ẩn khi điện thoại mở; gợi ý trỏ vào nút điện thoại, hội thoại và xoay màn vẫn hoạt động. Giữ bài học đang chờ. | Browser kiểm không có overlay phố che điện thoại. |
| QA-MOBILE thiếu bốn viewport mới | Bổ sung Nhà/Quán/Bản đồ tại 390×844, 360×740, 844×390, 740×360; ảnh và assertion tràn ngang. | Đây là kiểm tập trung, không phải nghiệm thu toàn hành trình nhập môn. |
| Cẩm nang và pháp lý sau gộp | `5416a535`: guide giải thích kiểm tuổi theo tuổi nhỏ nhất, bỏ lời hứa thời lượng truyện chưa được nghiệm thu. Kiểm 18 mục, solo/online, Nhà/Quán/TTTM và dữ liệu lưu tại máy; giữ nhãn NHÁP online. | Chủ dự án duyệt chủ thể/kênh liên hệ, cơ sở đồng ý/thu hồi, Auth/voice/chuyển dữ liệu, thời hạn lưu/backup và quyền tài sản theo C2C_REPORT. Không giả lập đã duyệt. |
| `content4` cũ và thời lượng truyện/nhập môn | Không sửa truyện chốt hoặc nới test hợp đồng cũ. | FIX-GAMEPLAY / điều phối C2: content4, bước nhập môn, thời lượng hành trình. |

## Kiểm chứng

Bằng chứng ngoài Git: `C:/Users/Admin/hp-world-work/phaseD/c2/fix-content-evidence/`.

- `npm ci` ở gốc đã thử và báo thiếu lockfile; `git ls-tree HEAD` xác nhận repo **không có package.json/package-lock.json gốc**. `npm ci` tại `server/` và `tools/qa/` đạt; dùng loader Three có sẵn của dự án cho Node tests.
- `tools/check_i18n.mjs`: đạt; `tools/pre_c2c_content.mjs`: 354 tệp, 1.894 chuỗi VI, 0 lỗi.
- Brand/solo/feedback: 17 đạt. Coach/map/quan-pending qua loader: 22 đạt. Lượt coach không loader ban đầu thiếu package Three; đã chạy lại đủ và xanh, không bỏ test.
- `tests/net`: 457 tổng, 455 đạt, 1 skip, **1 lỗi D16 traffic16_sim** (40 xe không tiến đủ 1 m trong 150 giây). Ngoài phạm vi nội dung; FIX-GAMEPLAY phụ trách. Không tính cổng này xanh và không miễn lỗi ngoài SO-9.
- `tests/pages` + wave7: **80 tổng, 79 đạt, 1 skip, 0 lỗi** (`pages.log`).
- `content4`: **7 tổng, 4 đạt, 3 lỗi**, tái hiện hợp đồng catalog/truyện cũ (`content4.log`); bàn giao FIX-GAMEPLAY/điều phối, không ghi xanh.
- Browser chạy `.sh` dưới gpulock, cổng10900–10903. Lượt đầu giữ ảnh `maps-before-label-fix.png`; đã xem ảnh và tìm thêm lỗi nhãn/coach thay vì chỉ dựa assertion không tràn.
- Browser cuối `fix_content_game.sh`: **exit0**, 13 nhóm kiểm, 0 lỗi JS; nhãn EN và việc ẩn gợi ý phố được assert ở cả bốn viewport. Đã xem ảnh sau sửa, nút lùi/đóng không còn bị gợi ý phố che. Đây là kiểm tập trung trên Chrome cảm ứng giả lập, không chứng nhận thiết bị di động vật lý.
- Cẩm nang/pháp lý `fix_content_guide.sh`: **exit0**, 10 lượt guide (desktop + bốn viewport cảm ứng, VI/EN) và 8 lượt privacy/terms (solo/online, VI/EN), **18 lượt đạt, 0 lỗi JS**; guide không lỗi HTTP. `guide/results.json` ghi chi tiết.
- Diag lite/full Radeon890M: cả hai `TẤT CẢ THỰC THỂ OK — 0 lỗi JS`. Các HTTP404 horizon trong máy QA là khoảng trống asset đã ghi ở QA-PC, chuyển chủ phần tài sản; không che chúng bằng kết luận 0 lỗi JS.
- Không sửa server nên không chạy lại `npm test` máy chủ; việc SO-9 thuộc FIX-SERVER.

Chưa chứng nhận đủ điều kiện phát hành: còn API tuổi, lỗi D16, quyền/pháp lý và các cổng ngoài phạm vi trên.
