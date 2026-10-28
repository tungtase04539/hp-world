# C-BRAND · F3 · 28/10/2026

Logo được chủ dự án chọn là phương án 3 trong `design/v3/canvas/Main.dc.html`: hoa phượng viền vàng, mỏ neo giữa nhị. Cùng một ảnh, không đổi màu giữa Phượng Hạ và Cảng Đêm. Chữ **Phố Cảng** là HTML, Baloo 2 800, phần “Cảng” lấy `accent`; nền chữ lấy `bg` để bảo đảm tương phản cả trên tranh nền. Các trang dùng token/font do C-TOKENS/C-FONTS cung cấp. Không sinh ảnh AI mới.

`ui3-f3-provenance.json` ghi prompt nguyên văn, model thật `gpt-image-2.5-sunburst`, thời điểm và SHA256 ảnh gốc F3/heroDay; mỗi ảnh dẫn xuất có SHA256 và dung lượng. Nhật ký gốc của chủ dự án là `C:/Users/Admin/hp-world-work/openai/spend.jsonl`. Ảnh gốc ở `design/img/`, không chép ảnh nguồn lớn vào bản phát hành.

- `mark-{1024,512,256,128,64,32}.{png,webp}`: nền trong, màu gốc; WebP lossless.
- `favicon-{16,32,48}.png` và `favicon.ico`: cắt hoa từ F3, bớt phần sóng dưới; ICO chứa ba ảnh PNG. `favicon.png` vẫn là bản 32 để giữ liên kết cũ.
- `icon-{192,512}.png`: F3 trên nền `bg.night`, góc bo theo ô 96px/radius26 của Main.
- `maskable-{192,512}.png`: nền đặc tràn lề; toàn bộ mark nằm trong hình vuông 56%, thuộc đường tròn an toàn 80%. Hệ điều hành quyết định hình ngoài.
- `apple-touch.png`: 180px, nền đặc; hệ điều hành bo góc.
- `og.jpg`: 1200×630, Chrome chụp `og.html`; heroDay, F3, chữ HTML “Phố Cảng” và “Ghé Hải Phòng, dạo một vòng phố”. Không SVG text/canvas.

Manifest giữ `id`, `start_url`, `scope`, chế độ hiển thị và các chức năng cũ. Metadata favicon/PWA/OG dùng chung trên index, điều khoản, quyền riêng tư, tải về và cẩm nang. `tools/ui3_brand_head.mjs` là đầu trang sinh cho trang 404 và các trang solo do Pages tạo; URL 404 dùng đường dẫn từ gốc để không hỏng khi mở URL sâu. Công cụ build vẫn dựng được các commit lịch sử chưa có F3 và các kho fixture tối thiểu.

Cẩm nang cũ dùng `.top span { display:none }` trên điện thoại để giấu tiêu đề phụ. Lockup HTML có span lồng nhau nên phải khai báo lại display của chính các span thương hiệu; liên kết logo dùng inline-flex để vùng bấm đạt 44px. Kiểm `--pages` chạy cả hai kích thước để tránh bỏ sót trường hợp chỉ xảy ra trên cảm ứng.

Tạo lại mark/icon/metadata: `npm ci --prefix server` rồi `node tools/gen_ui3_brand.mjs [đường-dẫn-design]`. Script đọc token trực tiếp từ `design/v3/ds/tokens.json`; không thêm bảng màu riêng. Tạo lại OG: `npm ci --prefix tools/qa`, rồi `node tools/qa/ui3_brand.mjs --og` (tự lấy gpulock). `docs/brand/og.html` chỉ dùng để tạo ảnh, không được phát hành.

Kiểm: `node --test tests/ui3_brand.test.mjs tests/d5_brand.test.mjs`; `node tools/check_brand.mjs`; các test Pages hiện có. Chụp game từ bản Pages đã gộp: đặt `UI3_BRAND_ROOT` tới bản dựng, chạy `node tools/qa/ui3_brand.mjs --evidence`. Preview trước khi gộp được ghi rõ, không thay cho bằng chứng cuối. Hiệu năng dùng `tools/perf.mjs` qua `--perf`, kiểm máy rảnh ≤10% CPU và ghi tier/GPU; nếu máy bận thì phép đo bị từ chối, không nâng ngưỡng để nhận kết quả.

Báo cáo/bằng chứng ngoài repo: `C:/Users/Admin/hp-world-work/phaseD/ui3/C-BRAND_REPORT.md`, `C:/Users/Admin/hp-world-work/phaseD/ui3/c-brand/`.
