# ECON-BAL — kiểm hồi quy 25/10/2026

BASE: `a25587e7bb721636672ca26bd5e49a58c3b46e44`. Không browser/GPU; không đổi ngưỡng kiểm. Log cuối bàn giao ngoài Git tại `C:/Users/Admin/hp-world-work/phaseD/more/econ-bal-evidence/`.

| Lệnh | Kết quả |
|---|---|
| `node --check` 6 tệp JS/MJS thay đổi/thêm | Đạt |
| `node tools/econ/sim.mjs` + `node tools/econ/report.mjs` | Sinh lại JSON/báo cáo xác định, đối soát tiền/thời gian |
| `node --test tests/econ_bal.test.mjs tests/life2.test.mjs` | 8 đạt, 0 trượt |
| Server: `node --test --test-concurrency=1 test/quan.test.js test/life2.test.js test/economy.test.js test/economy_http.test.js` | 14 đạt; lần quán cuối sau bổ sung test race: 3/3 đạt |
| `node --test --test-concurrency=1 "tests/pages/*.test.mjs" "tests/wave7*.test.mjs"` | 79 đạt, 1 bỏ qua, 0 trượt; kiểm lại commit7548f7bf cùng79/1/0 |
| `node --import ./tests/net/register.mjs --test --test-concurrency=1 "tests/net/*.test.mjs"` | 435 bài: 432 đạt, 2 trượt có sẵn, 1 bỏ qua |
| Server `npm test` | 753 bài: 749 đạt, 1 trượt SO-9 được phép, 3 bỏ qua; không lỗi khác |

Net chưa đạt toàn bộ: `roadprobe.test.mjs` vượt giới hạn2µs (lượt toàn bộ pothole2,776µs; riêng truy vấn2,639µs); `traffic16_sim.test.mjs` có40 xe không tiến đủ1m quá150s. Hai bài chạy lại trên worktree BASE sạch, detached: 13 bài, 11 đạt/2 trượt; pothole2,991µs và cùng40 xe. Worktree đối chứng đã gỡ sau kiểm. Đây là bằng chứng lỗi có sẵn, không miễn cổng và không nhận sẵn sàng demo; chuyển C2/D16 theo báo cáo tích hợp trước. N2 grip có1skip do bộ asset khả dụng không đủ.

Lượt net đầu dùng thiếu `--import ./tests/net/register.mjs` thất bại do thiếu ánh xạ Three/DOM; giữ `net.log` làm lịch sử, kết quả hợp lệ là `net-registered.log`. Không chữa bằng thay dependency/import của sản phẩm.

Test quán cuối xác nhận: cả NPC và P2P dùng trần18k; hai lượt mua khác mã sát trần chỉ một lượt được trả, bên mua của lượt từ chối không mất tiền, stock không bị trừ; NPC retry không nhân tiền; đóng/mở không reset; số thu30k lịch sử giữ nguyên; receipt cũ vẫn replay; mốc00:00VN cấp hạn mức ngày mới. Mô phỏng kiểm12 kịch bản14 ngày, chín độ nhạy, tám món ở nhiều thời lượng, paid-spin sink, mốc D1/hỗn hợp và mở rộng21 ngày (phân biệt với14 ngày demo).

Giới hạn sản phẩm: TTTM/máy gắp/khu vui chơi và cá→nguyên liệu quán chưa được gộp vào BASE này; không có bằng chứng runtime để tuyên bố đã cân các giao dịch chưa tồn tại. C2 cần chạy lại mô phỏng/test sau merge. Kết quả mô phỏng là giả định chơi, không phải số liệu thị trường hay chứng nhận hết lạm phát.
