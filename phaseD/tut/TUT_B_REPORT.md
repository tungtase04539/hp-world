# TUT-B — trạng thái triển khai

**CHƯA ĐẠT nghiệm thu TUT-B.** Đã nối thêm tính năng thật; còn hai adapter `moto-ride` và `keys`, chưa có hành trình liên tục 45–65 phút. Không coi ngân sách thiết kế, replay hoặc đặt vị trí QA là số đo người chơi.

Nhánh `d-tut`, worktree được giao. Không gọi tác tử con, không push/phát hành, không dùng dịch vụ sản xuất hoặc thay khoá.

## Thay đổi

- Hoàn tất lần merge `tonghop` đang dở với 6 tệp xung đột; giữ cả coach TUT-A và Home/Interior/Quán, bản dịch, Docker allowlist. Commit merge `f3cd1750`.
- Catalog giữ ID cũ, thêm vào cửa hàng và TTTM: **58 bước, 60 phút thiết kế, 56 adapter**. Xe ôm tới đích và trao chìa khoá vẫn ghi chưa nối; không tự đánh dấu hoàn thành.
- Nhà phát `home:entered` sau vào phòng; đặt **chậu lá** thành công mới phát `home:placed`. Quán phát opened/cooked sau ACK, gồm nhánh minigame bánh đa cua. Có khoá ngữ nghĩa cho mở nhà, đặt đồ, tên/mở quán, nguyên liệu, nấu và các thao tác chuẩn bị.
- Điện thoại có Máy ảnh dùng D4; chỉ phát `photo:saved` sau tạo blob và khởi động tải ảnh. Nối vào cửa hàng/TTTM sau phòng thật được dựng. Không cấp tiền/đồ từ các sự kiện UI.
- Bài dừng đèn đỏ dùng hình học vạch dừng và phase của traffic hiện có, kiểm hướng xe, cao độ, tốc độ và dừng liên tục hai giây; không thay mô phỏng giao thông hoặc biên nhận C1b.
- Nối kết bạn sau redeem thành công, nhóm sau xác nhận nhóm có từ hai người, xin vào Hội sau ACK apply/accept, chat nhóm sau POST thành công và mic sau người chơi chủ động bật thành công qua policy hiện hành. Mic vẫn được bỏ qua.
- `/v1/resident/cohort` chỉ nhận `{}`, xác thực cùng auth/rate limit, kiểm phiên sống, tài khoản active/16+, cùng nhóm tuổi và giai đoạn, chặn hai chiều. Danh sách chỉ gồm người đã chủ động tìm bạn trong hai phút; tối đa ba gợi ý, không vị trí/chat/mic, không tự kết bạn hoặc vào nhóm. Khi không có người phù hợp, app ghi rõ Linh là NPC. Bài tập NPC lưu trạng thái `practiced`, phân biệt với `done`; hoàn thành thật có ưu tiên khi merge. Tiến độ này không mở thưởng.
- Cẩm nang LD-GUIDE liên kết `?lesson=<id>` tới replay tương ứng; app Cẩm nang mở `resident-guide` với `{step}`. Replay không xoá hoàn thành hoặc biên nhận.
- Chuyển đổi save cũ phân biệt `skipped:true` với mảng skip/bitmask từng bước; không ép người đã bỏ toàn bộ học lại. Bước ăn T11 không được tính thành chuyến xe ôm.

## Kiểm chứng

Ảnh và JSON thực chạy: [tờ xem nhanh](review_b/index.html). Kết quả trong phần này sẽ được cập nhật sau các lượt đang chờ gpulock.

| Kiểm | Kết quả hiện có |
|---|---|
| Controller/projection/traffic/migration/VI-EN | 13/13 đạt, `focused-final.log` |
| Resident/cohort: unit + DB + HTTP/WS | 4/4 đạt, `resident-server.log`; gồm xác thực, opt-in, khác giai đoạn, banned, giới hạn input |
| Cohort qua net client/token thật đã resolve | 1/1 đạt, `cohort-net.log` |
| Pages + wave7 | 79 đạt, 1 skip, 0 lỗi, `pages-wave7-current.log` (commit trước bổ sung cohort); ba ca kiểm HEAD riêng đạt 3/3 |
| Net toàn bộ | 435 đạt, 1 skip, 2 lỗi trên 438, `net.log`: roadprobe và traffic16_sim 40 xe không tiến đủ 1 m trong hơn 150 giây; giữ nguyên assertion |
| `npm test` máy chủ | 759 bài: 755 đạt, 3 skip, chỉ SO-9 trượt (`bao-ve-bi-mat.ps1`), `server.log`; bộ resident/cohort mới chạy bổ sung 4/4 |
| Browser solo PC | Chặng Nhà/chậu lá/cửa hàng/TTTM/Quán/ảnh qua thao tác thật, 0 lỗi JS; dùng replay và đặt vị trí QA cho chặng đi xa |
| Browser điện thoại | Lượt đầu bị rotateHint chặn click; harness đã sửa để đóng gợi ý, đang chờ chạy lại |
| Diag lite/full | Lượt đầu đều exit 0, 0 lỗi JS, Radeon 890M TIER1/TIER3; chưa thay kiểm trọn chuỗi |
| Online hai client thật | Harness đã thêm; kết quả chưa được chứng nhận |

Các lỗi Pages ở lượt trước đến từ snapshot merge còn chuỗi TUT-A không qua bộ lọc nội dung. Đã chỉnh lời dẫn/phím; giữ log cũ và log kiểm lại, không nới bộ lọc hoặc ngưỡng.

## Phần còn thiếu để nghiệm thu

1. Nối xe ôm tới đích với đường vào/biên nhận có thẩm quyền, đồng thời giữ nguyên hợp đồng C1b. Nút gọi xe gần hiện có chủ yếu gọi xe cá nhân; không dùng nó làm chứng cứ đã được chở tới nơi.
2. Triển khai lễ nhận chìa khoá và cấp gói mới qua sổ cái/receipt trong transaction, ánh xạ món starter cũ và kiểm mô phỏng kinh tế. Chưa cấp thêm tiền/xe/đồ; `resident_progress` không đủ thẩm quyền.
3. Chạy bot liên tục qua toàn bộ bước trên solo + online hai client, PC + điện thoại ở tốc độ người chơi mô phỏng, đo từng bước và tổng 45–65 phút, chụp từng bước có chỉ dẫn. Hiện chỉ có các chặng kiểm riêng; chưa đạt yêu cầu 0 bước kẹt cho cả chuỗi.

## Chạy lại

```sh
HPW_GPU=igpu node tools/qa/gpulock.mjs run --gpu igpu -- bash tools/qa/tut_b.sh
HPW_GPU=igpu node tools/qa/gpulock.mjs run --gpu igpu -- bash tools/qa/tut_b_online.sh
node tools/qa/tut_b_index.mjs
```

Shell trap đóng HTTP 10130 của chính lượt chạy; browser/online server đóng trong `finally`, online dùng 10131/10132. Test resident dùng 10133–10136. Không dọn tiến trình hoặc khoá của việc khác.
