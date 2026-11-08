# ICN1 — 13 biểu tượng đồ hiếm

Ngày: 2026-11-08. Base hộp: `9ac5bda710990dd5ec16d5b69b23064f669cd17f` (snapshot noibo). Commit triển khai: `b6138f3436b6ad10401f0bd9c277c687530ecdd1`; báo cáo hoàn tất trong commit tiếp theo.

Đã thêm 13 hình tự làm của Claude Design được chủ dự án duyệt ngày 08/11 từ `/work/attach/ICN1-in/`. Sprite giữ namespace thực `d2-rare-*`, viewBox 24×24, currentColor, nét 1.75 và đầu/nối tròn; Sổ nhận tên logic `rare-*` và renderer thêm `d2-`. Tổng sprite: 183 → 196 symbol; nhóm rare: 30 → 43.

13 hàng `art.rows` đã dùng icon riêng, `iconMatch: exact`, bỏ `fallbackIcon`; `iconGaps: []`. Các hình, body và metadata khác được đối chiếu riêng. Nguồn/SHA, tiến độ và kết quả thô ở `/work/evidence/icn1/`.

Test mới `tests/v2/icn1_rare_icons.test.mjs` kiểm đủ 13 body theo SHA256 đầu vào đã duyệt, 43 symbol rare, hợp đồng nét, mọi đồ hiếm qua catalog thật và whitelist toàn sprite. Trước khi sửa production: 1 đạt / 2 trượt đúng thiếu icon và còn gaps; 7 test G16a/D6 cũ đạt trên base.

Test mới chạy trực tiếp đạt 3/3. Whitelist SVG UI3 hiện có đạt 6/6; whitelist toàn sprite D2 trong test ICN1 đạt. Đối chiếu `preservation.json`: đủ 183 symbol cũ còn nguyên từng byte; chỉ 13 hàng art đổi, ngoài `iconGaps` và ghi chú nguồn.

Contact sheet thực dùng `<use href="/assets/v2/d2-icons.svg#d2-rare-…">`, Chromium 156.0.8078.73, CPU, DPR1, viewport960×540, service worker bị chặn. Đã xem `/work/evidence/icn1/contact-64.png` (960×924) và `contact-128.png` (960×1708): đủ43 hình mỗi cỡ, không trống/cắt mép. Cả26 đối chiếu hình nguồn và symbol qua DOM đạt sai số tối đa1/255 ở64px và0 ở128px; màu kế thừa thứ hai hoạt động. Không lỗi page/console/request. Đây là kiểm SVG chức năng, không có kết luận GPU/hiệu năng/thế giới. Hai lần dựng harness đầu và lý do raster khác đường vẽ giữ trong `visual-attempt-1/` và `visual-attempt-2/`; không sửa hình để khớp phép đo.

Lệnh selector bắt buộc đang chạy, chọn349/1178 tệp, không chạy toàn suite. Các ràng buộc cũ 183 symbol, 13 gap và tái lập nguyên output trước ICN1 không tương thích với bổ sung được giao; phạm vi ICN1 không cho sửa test/generator/manifest cũ. Cụ thể, `tests/v2/d6_art.test.mjs` đòi183symbol/13gap và tra mọi icon qua manifest185ID; `tests/v2/g16a_ingestion.test.mjs` so từng byte output với fixture Design cũ. `tools/v2/gen_so16.mjs` vẫn sinh183symbol/13gap từ fixture đó: chạy lại sẽ ghi đè bổ sung ICN1. Bản sửa đã hoạt động qua `so_view.js` (tra trực tiếp sprite); manifest D2 lịch sử chưa có13ID mới. Cần đồng bộ hợp đồng nhập liệu/manifest và test cũ trong phạm vi tích hợp tiếp theo trước khi có thể kết luận GO. Báo cáo cuối sẽ ghi đủ số đếm và đối chứng lỗi.

Đối chứng đúng năm tệp client lỗi trên checkout base riêng đạt13/trượt9, không skip (`baseline-client.log`, `baseline-client-cases.jsonl`, `baseline-comparison.json`). Cả7 test G16a/D6 đạt trên base; ba assertion nói trên mới trượt sau ICN1. Chín kết quả lỗi còn lại tái hiện trên base: E10 census báo11 tệp đầu vào cũ chưa gate; G17b có bốn subtest vẫn đòi class `pc-btn`, lỗi parent tương ứng và timeout `.v2-cups-rewards`; G9 vẫn đòi heading cũ và timeout phone smoke. Không gán các lỗi kế thừa này cho ICN1. Checkout base đã được dọn, cây ứng viên không bị thay bytes.

STATUS: NO-GO: ba assertion G16a/D6 cũ xung đột yêu cầu 196 symbol/0 gap; cập nhật test/generator/manifest nằm ngoài phạm vi ICN1.
