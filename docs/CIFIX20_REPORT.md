# CIFIX20 — kiểm tra hồi quy I1d sau NXOe

`tests/v2/i1d_swap.test.mjs` **đã xanh trên 456089305a6d9df6512c693cc557b3d12790a631** (base được giao): 12 đạt, 0 hỏng, 0 skip, mã thoát 0. Áp dụng mục 1 của yêu cầu CIFIX20: không sửa mã chạy hoặc test đã xanh.

Đã đọc primer trước các thao tác khác, `CLAUDE.md`, phần liên quan trong `KNOWLEDGE.md`, đặc tả NXOe, `culprit.diff` và nhật ký CI được đính kèm. Không tìm merge hoặc dựng lại tổ tiên Git.

Nguyên nhân gốc và giới hạn bằng chứng: log tại `/work/attach/CIFIX20-in/logs/tests_v2_i1d_swap.test.mjs.log` ghi 9 ca component đạt, sau đó tiến trình tệp nhận `SIGKILL`; mục hỏng là bao ngoài của tệp, không có assertion component hỏng được ghi. Log không xác định bên gửi tín hiệu hoặc nguyên nhân bộ nhớ. Kết quả này không tái hiện trên base hiện tại; không đủ bằng chứng để quy nguyên nhân gốc cho một dòng NXOe hay xác định thay đổi trung gian đã làm test xanh.

Đối chiếu ý định NXOe với mã hiện tại: `js/v2/world_objects.js:11` đăng ký provider và tăng `fuelSerial`; `:164` kiểm tra disposal trước khi gọi buy, `:165` chỉ sửa request khi instance còn sống, `:167` dọn running theo identity; `:172` chụp provider/serial và `:176` kiểm lại disposal/provider/serial trước refill. Đây là các thay đổi sản xuất trong `culprit.diff`, đáp ứng ý định huỷ việc chưa gọi authority và giữ kết quả việc đã gọi. CIFIX20 không thay đổi các dòng này; không có bằng chứng từ lần chạy hiện tại yêu cầu sửa chúng.

Lệnh tái hiện được chạy nguyên văn hai lần, trước và sau khi thêm báo cáo, từ gốc repo:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1d_swap.test.mjs
```

| Mốc | Đạt | Hỏng | Skip | Mã thoát | Bằng chứng |
|---|---:|---:|---:|---:|---|
| CI cũ tại 8899bf7 (đầu vào, không chạy lại tổ tiên) | 9 | 1 | 0 | 1 | `CIFIX20-in/failures.txt`, log đính kèm |
| Trước thay đổi, base 456089305 | 12 | 0 | 0 | 0 | `/work/evidence/CIFIX20/before-i1d_swap.tap`, `before-i1d_swap.exit` |
| Sau thay đổi chỉ có báo cáo, cùng mã chạy/test | 12 | 0 | 0 | 0 | `/work/evidence/CIFIX20/after-i1d_swap.tap`, `after-i1d_swap.exit` |

Cả ba ca service/till/cups đều hoàn thành trong lần chạy hiện tại. Không suy rằng đây là các ca mới từ tổng số CI cũ: tiến trình CI cũ đã bị giết trước khi ghi chúng.

Đã kiểm kế hoạch bằng `node /work/attach/primer/test_select.mjs --base 456089305a6d9df6512c693cc557b3d12790a631 --json --no-cache`: `full=false`, chọn 17/1379 tệp qua các cạnh quét toàn repo do thêm báo cáo (`test-select-plan.json`, `test-select-plan.log`). Không chạy 17 tệp này vì CIFIX20 giới hạn ở tệp CI nêu trên và khu vực mã được sửa; không có mã được sửa. Không có dòng `TEST_SELECT pass=…` và không coi kế hoạch là kết quả test. Kiểm nghiệm thu sau commit dùng `node /work/attach/primer/accept_check.mjs --tag CIFIX20 --no-tests --out /work/evidence/CIFIX20/accept-check.json`; `--no-tests` chỉ tắt việc công cụ chạy lại selector ngoài phạm vi, hai lần chạy tệp CI có log riêng như bảng trên. Nhật ký nghiệm thu tại `/work/evidence/CIFIX20/accept-check.log`.

Thay đổi của lượt này chỉ là báo cáo `docs/CIFIX20_REPORT.md:1`. Không đổi kỳ vọng, skip, ngưỡng, fixture hoặc mã test; không có ngoại lệ cần chứng minh. Không có nguyên nhân gốc mới được xác minh để bổ sung vào `KNOWLEDGE.md`. Không sửa asset/ASSETS_SHA, công cụ AI hoặc cấu hình; không cài phụ thuộc, push hoặc deploy. Chỉ kiểm tra phạm vi được giao, không chạy cả bộ.

Bằng chứng được lưu dần tại `/work/evidence/CIFIX20/`: SHA base, phiên bản Node, thời điểm kiểm, SHA-256 của đầu vào cùng mã test/runtime, nhật ký lệnh và mã thoát. Báo cáo này xác nhận tệp đã xanh trên snapshot hiện tại; không tuyên bố đã tìm hoặc sửa nguyên nhân `SIGKILL` lịch sử.

STATUS: GO
