# G2cFUFU — polish Jobs4 (2026-11-06)

Baseline: `ccbbbe21` (base). Candidate: commit chứa báo cáo này.
Điều kiện nội dung đạt: `jobs4-primary` có trong board; thư mục feature có cả `jobs4.js` và `shop4.js`.

- Nút khóa giữ Nhận ca/Tiếp tục ca (VI/EN), thêm `aria-describedby` trỏ tới `.jobs4-reason`. Bộ đếm riêng của module cấp ID cho từng dòng khóa, tránh trùng khi nhiều bảng hoặc thẻ trùng nghề cùng xuất hiện và khi render lại.
- Section trong panel Jobs4 ở theme đêm dùng một viền 1px `--line-soft`, fallback `--line` hiện có. Bỏ `box-shadow` đêm vì `--shadow-1` đã chứa vòng viền thứ hai. Ngày giữ kiểu cũ; không đổi lớp, port, feature hoặc migration.

Kiểm tra:

- `node --test tests/v2/g2_*.test.mjs`: **19 đạt, 0 lỗi, 0 skip**.
- `node /work/evidence/g2cfufu/browser.mjs`: **4/4 kịch bản đạt**, Chromium 156.0.8078.73; board thật + CSS/font UI3 trong harness độc lập. Kiểm ba lý do khóa (gồm fallback), nhiều bảng, thẻ trùng nghề, render lại, nhãn tiếp tục ca, callback nhận ca và override `--line-soft`. Accessibility tree có đúng description cho từng nút khóa.
- Tương phản WCAG từ computed style, alpha-composite nền qua các ancestor, đo tiêu đề/card, XP, nút bật/tắt và lý do. Ngày-VI: **5,2310938647:1 ≥5,2:1** (nút accent). Đêm-EN: **5,6156327114:1 ≥5,6:1** (nút khóa). Cả640px và360px cùng kết quả. Không có pageerror, console error hay request lỗi.
- Đã xem bốn ảnh640×540/360×540: `day-vi-640.png`, `night-en-640.png`, `day-vi-360.png`, `night-en-360.png`. Hai thẻ minh họa không tràn ngang, nút cao48px; section đêm viền1px, shadow `none`.
- `git diff --check`: đạt.

Bằng chứng ngoài repo: `/work/evidence/g2cfufu/` có script tái chạy, fixture, `summary.json` (computed colors/ratio, accessibility tree, source SHA-256), ảnh, log trình duyệt và `g2-tests.tap`.

Giới hạn: chỉ nghiệm thu giao diện Jobs4 độc lập như G2cFU; không chạy thế giới/game-shot hoặc đo GPU/hiệu năng. Không cài phụ thuộc, không push.

STATUS: PASS
