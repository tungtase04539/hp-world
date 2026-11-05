# G3dFU — chưa có mã nền G3d để sửa HUD

Ngày kiểm tra: 2026-11-05. Phạm vi: bản sửa HUD `hoa_tieu`, thay cách phân tích
đường dẫn trong công cụ chụp ảnh và xác nhận bộ 40 test G3d.

Baseline được cấp: `9c19d4adbcaa6f2dc3fb172951b418963446b627` (`base`).
Candidate: chỉ thêm báo cáo này; chưa có thay đổi chức năng để nghiệm thu.

Checkout không chứa các tệp cần sửa:

- `css/v2/port/pilot.css`;
- `js/jobs4/port/pilot.js`;
- `tools/qa/g3d_shots.mjs`;
- `tools/qa/g3d_stage.html`;
- toàn bộ `tests/v2/g3d_*.test.mjs`.

`docs/G3d_REPORT.md` cũng chưa tồn tại trước lượt này. Các mô-đun G3d liên quan
`js/shared/v2/jobs/port/{pilot,pilot_physics}.js` và
`js/jobs4/port/pilot_props.js` đều vắng mặt. Phần port hiện có `frame.js`,
`props.js`, `common.js`, `design.js` và CSS khung `css/v2/port.css`.

Đã đọc `/work/attach/primer/PROJECT_PRIMER.md` trước khi kiểm tra repo. Gói
`/work/attach/G3d-in/` chứa đặc tả, dữ liệu thiết kế và công cụ kiểm hợp đồng cho
việc tạo G3d gốc; không chứa mã G3d đã triển khai, bộ 40 test hoặc ảnh
`small-channel.png`. Các ref Git cục bộ chỉ có nhánh `main` và một commit
`base`; repo không shallow. Không có phiên bản G3d trong lịch sử được cấp để
khôi phục. Không dựng lại tính năng từ đặc tả vì yêu cầu hiện tại chỉ cho phép
sửa bố cục và công cụ QA trong phạm vi đã nêu.

| Yêu cầu | Kết quả |
| --- | --- |
| HUD 844×390 và 390×844; mục tiêu chạm ≥44px | Chưa kiểm được: thiếu mount, CSS và stage G3d. |
| Bổ sung kiểm rect bị cắt/chồng trong ảnh ngang | Chưa sửa được: thiếu `g3d_shots.mjs` và stage. |
| Thay URL base giả bằng cách parse chỉ đường dẫn | Chưa sửa được: thiếu `g3d_shots.mjs`; chưa có kết quả secscan cho bản sửa. |
| Giữ nguyên 40/40 test | Không đạt điều kiện nghiệm thu: tìm thấy 0 tệp test G3d, chạy 0 test. |
| Không đổi exports/Provides | Không thay đổi mã ứng dụng hay hợp đồng. |

Lệnh bắt buộc đã chạy từ gốc repo:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g3d_*.test.mjs
```

Node trả exit code `0` nhưng báo `tests 0`, `pass 0`, `fail 0`, `skipped 0`.
Đây là bộ test rỗng, không phải kết quả 40/40. Không chạy browser, đo hiệu năng
hay báo ảnh HUD đạt khi stage và mã cần kiểm chưa có.

Bằng chứng ngoài repo đã được lưu trong `/work/evidence/g3dfu/`:

- `baseline.json`: commit, lịch sử/ref, trạng thái ban đầu, danh sách tệp thiếu,
  cây port hiện có, danh sách và SHA256 tệp đính kèm;
- `required-tests.txt`: lệnh bắt buộc, output thực tế và exit code;
- `acceptance.json`: đối chiếu từng yêu cầu, số test mong đợi 40 và số thực tế 0;
- `review.txt`: kiểm tra diff, phạm vi tệp và commit bàn giao.

Để tiếp tục cần checkout hoặc bản vá của G3d đã triển khai, gồm các tệp trong
phạm vi sửa và bộ 40 test gốc. Sau khi có mã nền mới có thể sửa HUD, bổ sung
kiểm rect, thay cách parse đường dẫn và chạy nghiệm thu hai hướng màn hình.

STATUS: NO-GO
