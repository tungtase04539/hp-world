# TUT-B — trạng thái triển khai

**CHƯA ĐẠT nghiệm thu TUT-B.** Đã nối thêm tính năng thật; còn hai adapter `moto-ride` và `keys`, chưa có hành trình liên tục 45–65 phút. Không coi ngân sách thiết kế, replay hoặc đặt vị trí QA là số đo người chơi.

## F-TUT · sửa sau soát 26/10/2026

- Đã sửa HIGH bài ăn kẹt khi ăn trước hoặc tải lại: runtime đối chiếu kết quả `quests.food` đã lưu lúc bài ăn hoạt động. Không gọi lại `completeFood`, không xoá save, không cấp lại thưởng. Unit hồi quy 3/3, toàn bộ coach 12/12. Hai fixture trình duyệt chạy runtime thật (ăn trước bài / có bữa ăn đã lưu lúc boot), gồm replay và giữ nguyên save nhiệm vụ: 2/2, 0 lỗi JS, Radeon 890M TIER1. Fixture thiết lập save và gọi API nhiệm vụ; không phải kiểm minigame bằng thao tác người chơi hoặc hành trình toàn khóa.
- HIGH `moto-ride`/`keys` **chưa sửa**. `callNearbyMoto` gọi xe cá nhân, không có kết quả chuyến xe ôm. Receipt `tutorial3_ride` hiện khóa theo onboarding T11/T13 và vị trí xuất phát, không nhận ID bài resident; ghép nó với tiến độ client sẽ không tạo bằng chứng hợp lệ. Starter cũ trong `saveOnboarding` chỉ cấp `STARTER_ITEMS`, chưa có transaction/receipt cho gói resident và ánh xạ chênh lệch. Lượt này chưa triển khai phần authority, receipt và gói mới; giữ hai adapter chưa nối, không coi là đã xử lý HIGH.
- NOTE hành trình liên tục **chưa giải quyết** vì còn hai adapter trên. Giữ `verifiedContinuous:false`; không dùng test fixture/replay, tổng phút thiết kế hoặc ảnh chặng để khẳng định 45–65 phút/0 bước kẹt toàn khóa. Báo cáo chi tiết kiểm lại và lý do còn lại được ghi cuối `C:/Users/Admin/hp-world-work/phaseD/REVIEW_TUT.md`, mục `Đã sửa`; log mới ở `C:/Users/Admin/hp-world-work/phaseD/tut/fixes/`.
- Kiểm lại cuối: Pages/wave7 79 đạt/1 skip; net 435 đạt/1 skip/2 trượt (roadprobe và traffic16 như review); server `npm test` 762 bài, 758 đạt/3 skip, chỉ SO-9 trượt tại `bao-ve-bi-mat.ps1`. Giữ nguyên assertion. Solo PC/mobile qua các chặng hiện có và online hai client 3 chặng đạt, errors=[]; diag lite/full 0 JS trên Radeon 890M TIER1/TIER3. Hồi quy food GPU wrapper exit 0; online wrapper exit 0. GPU chạy qua gpulock + `.sh`, dải 10130–10138; cuối lượt không còn listener 10130–10139. Ảnh/log harness mới giữ ngoài repo ở `fixes/qa/`, hoàn nguyên ảnh/log chặng cũ trong worktree.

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
- Bước kết bạn biết dẫn qua nút mở chat khi form Bạn bè đang ẩn; không bắt người mới tự tìm nút không có chỉ dẫn.
- Sửa lỗi thẻ nhập môn đè hộp thoại NPC: thẻ nhường chỗ, vòng sáng tạm chỉ hộp thoại để nghe tiếp. Không tự đóng lời chào hoặc bỏ qua kết quả học trong game.

## Kiểm chứng

Ảnh và JSON thực chạy: [tờ xem nhanh](review_b/index.html). Đây là kiểm riêng từng chặng, không phải chứng nhận hoàn thành cả khóa.

| Kiểm | Kết quả hiện có |
|---|---|
| Controller/projection/traffic/migration/VI-EN | 13/13 đạt, `focused-latest.log` |
| Resident/cohort: unit + DB + HTTP/WS | 5/5 đạt, `resident-server-final.log`; gồm xác thực, opt-in, khác giai đoạn, banned, input, hạn giờ hiện hành và phiên đổi giữa lúc kiểm policy |
| Cohort qua net client/token thật đã resolve | 1/1 đạt, `cohort-net.log` |
| Pages + wave7 | 79 đạt, 1 skip, 0 lỗi, `pages-wave7-current.log` (commit trước bổ sung cohort); kiểm lại HEAD có cohort 3/3, `pages-cohort-head.log`; chạy lại trọn tệp build_pages 28/28, `pages-final-head.log` |
| Net toàn bộ | Lượt chạy lại: 435 đạt, 1 skip, 2 lỗi trên 438, `net-current.log`: roadprobe và traffic16_sim 40 xe không tiến đủ 1 m trong hơn 150 giây; giữ nguyên assertion |
| `npm test` máy chủ | 759 bài: 755 đạt, 3 skip, chỉ SO-9 trượt (`bao-ve-bi-mat.ps1`), `server.log`; bộ resident/cohort mới chạy bổ sung 5/5 |
| Browser solo PC | Chặng Nhà/chậu lá/cửa hàng/TTTM/Quán/ảnh qua thao tác thật, 0 lỗi JS; dùng replay và đặt vị trí QA cho chặng đi xa, `feature-browser.json` |
| Browser điện thoại | Chạy lại cùng các chặng PC đạt, 0 lỗi JS, `feature-browser.json`; lượt đầu bị rotateHint chặn click, harness đã sửa đóng gợi ý bằng nút thật |
| Diag lite/full | Chạy lại sau sửa hộp thoại: mọi thực thể OK, 0 lỗi JS, Radeon 890M TIER1/TIER3, `diag-lite.log`, `diag-full.log`; wrapper solo PC/mobile + hai diag exit **0**, `gpu-final.exit`. Không thay kiểm trọn chuỗi |
| Online hai client thật | 3 chặng đạt: tìm bạn/NPC + matching qua máy chủ, kết bạn bằng UI điện thoại/ACK, hai người cùng phòng Nhà; `two-client.json`, 0 lỗi JS. Một Chrome, hai browser context PC/mobile; không phải chuỗi toàn khóa |

Các lỗi Pages ở lượt trước đến từ snapshot merge còn chuỗi TUT-A không qua bộ lọc nội dung. Đã chỉnh lời dẫn/phím; giữ log cũ và log kiểm lại, không nới bộ lọc hoặc ngưỡng.

Roadprobe chạy riêng cũng còn lỗi tốc độ: 3,487 µs so với ngưỡng 2 µs (`roadprobe-isolated.log`). Không coi lỗi này là đã xanh khi chạy tách bộ. `coverage.json` liệt kê đủ 58 ID và ghi `verifiedContinuous:false`; không suy ảnh từng chặng thành bằng chứng toàn khóa.

Các lượt online đầu phát hiện hộp dữ liệu mở muộn, form chat đang thu và thẻ coach đè lời chào. Giữ log `two-client-first.log` đến `two-client-fifth.log`; harness chờ/đóng hộp dữ liệu bằng nút thật, đi qua HUD/chat, bấm lời chào. Lượt sau sửa UI đạt ba chặng nêu trên; không che lỗi bằng forced click hoặc tự phát tín hiệu hoàn thành.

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

Kiểm dọn cuối tại `review_b/cleanup.json`: không còn listener trong 10130–10139 hoặc tiến trình bot TUT-B; không giết tiến trình của công việc khác. Tờ xem nhanh có 22 ảnh. Mã chức năng kiểm cuối gồm sửa ưu tiên hộp thoại ở `72b6a0ca`; chỉ báo cáo/bằng chứng được chốt sau đó. Không push/phát hành.
