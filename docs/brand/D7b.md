# D7b — ảnh bìa phủ toàn màn hình (24/10/2026)

Ảnh mặc định được vẽ nối bằng **GPT Image 2**, qua CLI `imagegen` đi kèm Codex, edit có mặt nạ. Không kéo giãn. Ba bản: 2048×1152 (16:9), 2688×1152 (21:9 chính xác 7:3), 864×1536 (9:16). Raw/input/mask ở `C:/Users/Admin/hp-world-work/phaseD/art-source/d7b/`; prompt đầy đủ và SHA-256 trong [d7b-provenance.json](d7b-provenance.json).

Mặt nạ bảo vệ phần bên phải của ảnh gốc từ x=680, vẽ lại vùng xanh có sẵn và phần canvas mở rộng. Wide đặt ảnh gốc tại (512,128), ultra (1152,128), mobile (-672,512). Ảnh API có thể diễn giải lại vùng bảo vệ; đã xem trực tiếp cả ba đầu ra, không thấy đường ghép, vật thể kỳ lạ, chữ/logo hoặc mặt bị cắt. Hai người giữ trang phục và vị trí tương đối. Prompt không chứa tên game/thương hiệu.

Chỉ thực hiện **3 request trả phí** quality medium. CLI không lưu response usage: chưa có số tiền hoá đơn chính xác; dự phòng bảo thủ $1/request, tổng $3. Không coi số dự phòng là chi phí thực. Không tạo thêm hai cảnh dự phòng để giữ trần dự phòng. Lần đầu SDK cũ ném TypeError trước HTTP; nâng dependency openai rồi mới gọi API thành công. Khóa chỉ đọc từ tệp, không ghi vào repo/log.

## Tích hợp

- `tools/gen_fullbleed.mjs` sinh 6 derivative AVIF/WebP và thêm allowlist đích danh, chạy lại không nhân đôi manifest.
- `assets/brand/fullbleed-{wide,ultra,mobile}.{avif,webp}` dùng chung trên trang đầu và title/loading/ready; `<picture>` theo aspect ratio <=1, >=2 và landscape còn lại. `object-fit:cover`, neo 78% landscape / 65% portrait.
- Gradient radial/linear mềm quanh khung; kính blur có nền tối dự phòng khi thiếu backdrop-filter. Logo raster PNG sẵn có giảm transfer so với SVG, không đổi nhận diện.
- Renderer/GPU chuyển vào dialog Cài đặt → Chẩn đoán (có nút ở title và HUD), tương thích hệ thống modal chặn điều khiển. Cảnh báo xoay ngang chỉ xuất hiện sau title, tránh che màn chờ portrait.

## Kiểm tra

`tools/qa/d7b_capture.mjs`: sáu kích thước 1366×768, 1440×900, 1920×1080, 2560×1080, 768×1024, 390×844. Ảnh loading lấy qua luồng bấm Chơi → nhập năm sinh, giữ response bootguard để chụp đúng trạng thái trước module game; ảnh ready trong lô này là fixture đổi nhãn nút để kiểm bố cục. `tools/qa/d7b_runtime.mjs` kiểm thêm game thực, chờ boot hoàn tất, chụp ready desktop/portrait và mở Diagnostics đọc renderer thật. Không nhầm fixture với bằng chứng boot.

Lệnh `.sh` có trap tắt http.server 9647, Chrome đóng trong finally; toàn bộ chạy qua gpulock igpu. Evidence ngoài git ở `art-source/d7b/qa/` (`report.json`, `lighthouse.json`, `runtime.json`, ảnh JPG); contact sheet tại `C:/Users/Admin/hp-world-work/phaseD/fullbleed_contact.jpg`. Vùng trống của contact sheet là nền bố trí tờ kiểm, không phải nền trang.

`node tools/check_brand.mjs` đạt. Pages tests 36/37 đạt; bài kiểm chưa đăng nhập Cloudflare nhận exit 9 thay 2 do môi trường có `HPW_NO_DEPLOY=1` bắt buộc cấm phát hành. Không bỏ cờ cấm deploy để chạy test đó. Không push/deploy.

Kết quả cuối: Lighthouse mobile performance **89**, accessibility **100**, color-contrast pass, TBT **0 ms**. Transfer trang đầu khoảng 453 KB portrait / 567 KB desktop. Runtime thật: TIER 1, AMD Radeon 890M, ready ~8,36 s, **0 lỗi JS**; Diagnostics đọc được renderer thật. Đã xem contact sheet và ảnh runtime desktop/portrait, không còn lớp xoay ngang che title, không cắt mặt. Server/Chrome của tác vụ đã đóng.
