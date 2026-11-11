# CIFIX18 — kiểm lại hồi quy NX21 trên base hiện tại

`tests/v2/nx21_port_isolation.test.mjs` **đã xanh trên `58be23a409aded946a19628c81b4006bcd418bed`**: 47 đạt, 0 hỏng, 0 skip, exit 0. Cây sạch khi bắt đầu. Theo mục 1 của giao việc, giữ nguyên mã chạy và toàn bộ test; chỉ thêm báo cáo này.

## Chẩn đoán và phạm vi

Đã đọc primer, CLAUDE.md, phần KNOWLEDGE.md liên quan, `docs/CIFIX13_REPORT.md`, đặc tả NX09 và `culprit.diff` đính kèm. Không tìm merge hoặc dựng tổ tiên noibo bằng Git.

Tư liệu CI tại `failures.txt` ghi tiến trình test bị `SIGKILL` sau khoảng 20,1 giây: runner báo 1 test, 0 đạt, 1 hỏng, 0 skip; không có assertion hình học hoặc stack nguyên nhân. Lần chạy trên base hiện tại hoàn tất sau 224,90 giây, không nhận SIGKILL. Không tái hiện được lỗi nên chưa xác định được nguyên nhân gốc của tín hiệu kill trong CI; không suy nguyên nhân từ riêng tín hiệu này.

Đã đối chiếu thay đổi NX09: hunk `crane.js` chuyển phép đo HUD từ stage sang overlay để dùng chung hệ tọa độ CSS, bổ sung scale và invalidation. CIFIX13 đã ghi nhận lỗi host không có CSS engine và sửa nhánh dự phòng. Base hiện tại có sẵn kiểm tra hai kích thước CSS hữu hạn tại `js/jobs4/port/crane.js:217` và chọn rect stage khi chưa resolve CSS tại `js/jobs4/port/crane.js:220`. Các byte này được giữ nguyên. Không lặp lại bản sửa CIFIX13, cũng không coi báo cáo CIFIX13 là bằng chứng giải thích SIGKILL của lượt CI được đính kèm.

Không có sửa runtime cần ghi tệp:dòng; thay đổi duy nhất là `docs/CIFIX18_REPORT.md:1`. Không phát hiện thêm nguyên nhân hoặc bẫy kỹ thuật đã được chứng minh để bổ sung KNOWLEDGE.md. Ý định NX09 về đo HUD, camera, vật lý/chấm điểm và replay giữ nguyên trên base.

## Kiểm thử

Chạy từ gốc repo bằng đúng lệnh được giao, không bổ sung biến môi trường hoặc đổi giới hạn thời gian:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/nx21_port_isolation.test.mjs
```

| Tệp | Trước: đạt/hỏng/skip | Bàn giao: đạt/hỏng/skip | Exit |
| --- | --- | --- | --- |
| tests/v2/nx21_port_isolation.test.mjs | 47/0/0 | 47/0/0 | 0 |

Hai cột dùng cùng một lần chạy trên mã không đổi; không có lần đo sau một bản vá runtime. Cancelled 0, todo 0. Cả 36 trường hợp mutation/positive control qua G3a/G3c, ordinary consumers và source export không có Git đều đạt. Hai diagnostic historical audit chỉ thông báo chưa opt-in như hợp đồng hiện có; không có test bị skip.

Không thêm/sửa test, helper, kỳ vọng, ngưỡng hay điều kiện bỏ qua. Không có ngoại lệ thay test cần chứng minh. Không chạy test khác hoặc cả bộ vì không sửa khu vực mã nào; lệnh NX21 đã tự thực thi hai consumer G3a/G3c cần thiết.

## Bằng chứng và nghiệm thu

Bằng chứng tại `/work/evidence/cifix18/`:

- `dispatch.json`: SHA base và SHA-256 các tệp runtime/test trọng tâm cùng hai tư liệu NX09.
- `before-nx21.log`: toàn bộ kết quả của lệnh CI; `before-nx21.resources.json`: argv, exit 0, thời gian và RSS của tiến trình con.
- `handoff.json`: đối chiếu hash sau khi viết báo cáo, số test và phạm vi thay đổi.
- `acceptance.json`, `acceptance.log`: kết quả kiểm cấu trúc sau commit.

Lệnh nghiệm thu sau commit:

```sh
node /work/attach/primer/accept_check.mjs --tag CIFIX18 --spec /in/task.md --report docs/CIFIX18_REPORT.md --no-tests --out /work/evidence/cifix18/acceptance.json
```

`--no-tests` giữ phạm vi kiểm thử theo mục 4 của giao việc; test CI bắt buộc đã thực thi riêng ở trên. Không đổi asset/ASSETS_SHA, tools/ai, cấu hình hoặc phụ thuộc. Không push/deploy.

STATUS: GO
