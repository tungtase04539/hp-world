# Phản biện Đợt 3 — dot3q — 2026-10-24

Phạm vi: `git diff dot3...dot3q`, 91 tệp, +9630/-50 tại HEAD trước sửa `3ed3bc2390728faf886b6ce870de10451ec99d27`. Một lượt phản biện với ba lớp blind/edge/acceptance, khử trùng, một lượt sửa và kiểm hồi quy. Đối chiếu DOT3Q_SPEC.md, CLAUDE.md, KNOWLEDGE §8c/Đợt 1/2/3 và báo cáo các sóng. Mức 3 = cao, 2 = vừa, 1 = thấp; sửa từ mức 2. Không đổi cờ production hoặc trạng thái duyệt nội dung.

| ID | Mức | Nguồn | Phát hiện và bằng chứng trước sửa | Kết quả lượt sửa |
|---|---:|---|---|---|
| R1 | 3 | edge + acceptance | `js/dot3q.js:199` dừng frame khi tốt nghiệp, skip-all hoặc tắt gợi ý. Đây cũng là nơi duy nhất ghi `enteredAt`; `passport3_core.js:47` từ chối dấu thiếu dwell. Sau tốt nghiệp không thể lấy các dấu mới. | Đã sửa: lấy mẫu vị trí/dwell độc lập với nhập môn; test controller thật bao phủ hints-off và tốt nghiệp rồi tới địa danh mới. |
| R2 | 3 | edge | `js/dot3q.js:31` coi tồn tại `ctx.net` là online, dù `mpSolo` đặt `net.mode='solo'`. Không tạo solo adapter nên skip/đồ/dấu không hoạt động. | Đã sửa: khởi tạo sau quyết định ở màn hình bắt đầu, chọn adapter bằng `net.online`; test có cấu hình net nhưng chọn solo và cấm mọi lời gọi mạng. |
| R3 | 3 | blind + acceptance | `js/ui/questbook3.js:74–91` chỉ hiển thị/theo dõi. Không có lời gọi start/claim trong integration, nên nhiệm vụ thường không nhận/nhận thưởng được. | Đã nối nút VI/EN tới reducers solo hoặc intent máy chủ; trả thưởng vẫn sau commit. Hành vi tiến độ còn phụ thuộc R4. |
| R4 | 3 | blind | `server/src/game/quest3_world.js:66–77,169` chỉ phát talk/read/goto và `verifiedContext={}`. Collect/photo/deliver/choice/wait cần cho truyện không có adapter sản xuất; story.1.1 đã kẹt ở collect khi staging. Solo cũng chưa nối các sự kiện thế giới tới observeQuest. | **Còn mở về chức năng.** Đã giảm rủi ro online: capability máy chủ loại định nghĩa không thể phát đủ bằng chứng khỏi catalog và từ chối start bằng 503, không tạo tiến độ kẹt. Không giả tạo bằng chứng hoặc mở reviewed thành live. Cần triển khai adapter thật và hành trình truyện trước khi nhận hoàn thành Đợt 3. |
| R5 | 2 | blind | `quest3_store.js:54` giới hạn 100 dòng, `quest3_engine.js:335` chỉ tìm done trong snapshot. Hoàn tất cũ bị đẩy ra thì claim luôn từ chối. | Đã sửa đường command: tra completion bền theo account+quest khi vắng snapshot, vẫn dùng định nghĩa pinned/revision/ledger transaction; giữ định nghĩa done trong catalog cho UI hiện có. Test >100 dòng và lặp claim xác nhận chỉ trả một lần. Lịch sử UI vẫn là 100 dòng; chưa có phân trang để duyệt mọi completion cũ. |
| R6 | 2 | blind | `jobs3.js:38–61` nhả account lock trước khi tra/tạo offer UUID; GET đồng thời tạo nhiều offer cho cùng tài khoản/nghề. | Đã sửa: tra và cấp offer trong cùng transaction giữ account lock; response dùng offer thực sự được chọn. Test 8 GET qua hai service instances: mỗi nghề chỉ một offer. Không đổi cách tính lương/cap. |
| R7 | 2 | edge | `css/dot3q.css:45–49` chỉ giới hạn chiều cao ở media width≤650; điện thoại nằm ngang rộng hơn có bài hướng dẫn tràn màn hình, không cuộn tới nút. | Đã thêm max-height theo viewport/safe area và overflow-y:auto cho mọi chiều rộng. Kiểm chạm landscape được ghi riêng trong shots. |
| R8 | 3 | acceptance | `waves/F5.md` ghi quest-event p95=2.3439ms (trần <2), CPU lite tới +2.9ms (trần +0.5), lượt bot cuối 1000/1200 và 5/6 worker. | **Còn mở.** Không dùng số cũ để nhận cổng mới. Đo mới phải qua precheck máy rảnh; lưu lý do chặn và kết quả thật, không hạ ngưỡng hoặc thay cảnh. JS gzip được đo lại riêng. |

Không xác lập thêm lỗi mức ≥2 về đọc chữ tự do của trẻ, broadcast tiến độ/ví, P2P, tip/gacha, upload ảnh hoặc PII metrics trong diff này. Kiểm quyền hiện tại vẫn đi qua gateway/playtime/age; ledger và cấp đồ vẫn idempotent. Nội dung mới dùng NPC hư cấu và địa danh theo ngoại lệ tên địa danh của CLAUDE; lint nội dung kiểm bản dịch/tên cấm đạt. Đây là kết quả kiểm mã/nội dung trong repo, không phải chứng nhận nguồn gốc bản quyền bên ngoài.

## Kiểm chứng

| Cổng | Kết quả lượt này | Bằng chứng |
|---|---|---|
| Pure contract/onboarding/passport/ride | 16/16 đạt | `pure-final.log` |
| Máy chủ quest/job/tutorial/cache/crash/erase/DB | 77/77 đạt, gồm các ca mới | `quest-final.log` |
| Net toàn bộ, concurrency=1 | 395/396; trượt roadprobe pothole 2.389µs >2µs | `net-final.log`; lượt đầu concurrency mặc định 393/394, cùng bài đo 2.281µs |
| Pages/wave7 | 71/71 đạt | `pages-final.log`; HPW_NO_DEPLOY=0 chỉ trong tiến trình test dùng wrangler stub, không deploy |
| Acceptance mù | 6/6 đạt | `acceptance-final.log` |
| Lint nội dung | exit 0 | `content.log` |
| Release JS gzip | before-book 22523/22528B; tổng 30952/46080B, đạt | `shots/size_release.json`; cùng releaseText, baseline/exclusions như F5 |
| Release diag lite/full | exit 0/0, JS errors 0/0; tier 1/3, iGPU AMD 890M | `shots/diag-*.log`, `diag-final-*.json/png`; đã xem cả hai ảnh |
| Điện thoại/chạm landscape | 14 bước skip riêng, đủ 4 entitlement, 0 lỗi JS | `shots/mobile-result.json`, `mobile-landscape-T8.png`; đã xem ảnh |
| Chiều cao T8 ở 812×375 | top18/bottom357px; client337/scroll510px; overflow auto | `shots/mobile-geometry.json` |
| Quest-event/render-CPU/1.200 bot | **Chặn trước đo**, không có kết quả nhận cổng mới | `shots/perf-precheck.json`: 60 mẫu, CPU mean37.488%, 16 blockers Chrome/Blender/node; precheck sau khi đóng Chrome chức năng của lượt review |
| npm test toàn bộ máy chủ | **Lượt cuối 634 test: 632 qua, chỉ 1 lỗi SO-9 được phép, 1 PostgreSQL skip**. Lượt đầu 633 test: 631 qua, cùng SO-9 và PG skip; test capability mới được thêm sau lúc file tương ứng đã nạp ở lượt đầu. | `server-test.log`, `server-final.log` |

Không sửa kỳ vọng test, trần hiệu năng hoặc bỏ ca lỗi. Không dùng exit 0 của helper bot F5 thiếu worker làm bằng chứng đạt. Log và script tái lập ở thư mục review cạnh worktree. R4/R8 còn mở nên chưa đủ điều kiện STATUS merged, kể cả khi các test chức năng khác xanh.

## Kết quả và dọn phiên

Đã sửa sáu đường lỗi R1/R2/R3/R5/R6/R7, giảm rủi ro R4 bằng kiểm capability phía máy chủ; R4 vẫn thiếu chức năng và R8 chưa đạt/chưa được chứng minh lại. Net còn một lỗi đo thời gian ở roadprobe có từ lượt nền, không thuộc diff sửa. Không hạ chuẩn để nhận gộp.

Chrome của diag/mobile được đóng trong finally; HTTP 9758/9759 đã tắt. `cleanup.json` xác nhận không còn listener hoặc QA runner thuộc lượt này. Không tắt Chrome/Blender/node của tác vụ khác và không đụng zombie Chrome 27380. Các khóa GPU của lượt này đã được nhả khi runner thoát. Bản báo cáo này được lưu thêm ở `wt/docs/reviews/dot3q.md` cùng commit sửa và KNOWLEDGE §10. Không push/phát hành.

STATUS: failed R4 thiếu adapter tiến độ truyện/solo; R8 cổng hiệu năng còn mở và bị precheck chặn; net roadprobe 2.389µs vượt 2µs
