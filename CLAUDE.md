# Hải Phòng 3D

**ĐỌC `KNOWLEDGE.md` TRƯỚC KHI LÀM BẤT CỨ VIỆC GÌ.** Đó là sổ tay kỹ thuật của dự án:
hệ tọa độ & phép chiếu, công thức địa hình, quy trình Meshy photo→3D chất lượng cao,
pipeline dữ liệu OSM (`tools/`), lưu trữ asset nặng (nhánh `assets-storage`), kiểm thử, deploy.

Quy tắc nhanh:
- Mô hình địa danh: từ ẢNH THẬT, chất lượng tối đa, KHÔNG nén lossy (chỉ meshopt geometry).
- `js/mapdata.js` là file SINH TỰ ĐỘNG — sửa `tools/process_osm.mjs` rồi chạy lại, đừng sửa tay.
- Chạy `tools/diag.mjs` + `tools/waterbfs.mjs` + xem ảnh `tools/tour.mjs` trước khi push.
- Đổi asset/`ASSETS_SHA` → chạy `node tools/check_assets.mjs` (mọi URL GLB phải có cả bản gốc lẫn `assets_lite/` ở SHA ghim).
- Cảm ứng KHÔNG phải máy yếu: chất lượng theo `TIER` (js/device.js), cảm ứng chỉ cho UI. Mọi phép đo perf ghi `__hp.tier` + `__hp.gpu`.
- Có kiến thức/kỹ thuật/công thức mới → CẬP NHẬT `KNOWLEDGE.md` trong cùng commit.
- KHÔNG commit API key.
- GIỜ THẤP ĐIỂM DeepSeek (chủ dự án 21/10/2026: tối ưu tiền): việc DeepSeek KHỐI LƯỢNG LỚN (ước > ~$1) chỉ chạy giờ thấp điểm qua `node tools/ai/ds_offpeak.mjs run -- <lệnh resumable>` (cao điểm = 01–04 và 06–10 UTC thứ Hai–Sáu = 08–11 và 13–17 giờ VN, giá ×2). Trong giờ cao điểm làm việc KHÔNG cần DeepSeek (code, GPU, Claude), xếp lịch để việc DeepSeek lớn rơi vào khung rẻ.
- BẢN QUYỀN (chủ dự án 21/10/2026, Việt Nam rất gắt): TUYỆT ĐỐI không sao chép nội dung có bản quyền. Game khác CHỈ để tham khảo; mọi nội dung, tên gọi, hình ảnh, cốt truyện, giao diện phải TỰ SÁNG TẠO. Mô hình/texture chỉ từ ảnh chủ dự án tự chụp hoặc nguồn có giấy phép rõ (Wikimedia PD/CC + ghi công). Ảnh Google (Street View/Earth/Images) chỉ đối chiếu nội bộ trên máy, KHÔNG phát hành. Biển hiệu: từ chung theo loại, không tên kinh doanh thật. Tên địa danh/công trình biểu tượng của thành phố GIỮ NGUYÊN.
- Làm cùng DeepSeek (trợ thủ): đọc `docs/ai/SO_TAY_CHUNG.md` trước; giao việc qua `tools/ai/ds_cc.mjs` (Claude Code + DeepSeek, hồ sơ quyền) hoặc `tools/ai/ds_min.mjs`; mọi kết quả phải kiểm; cuối việc duyệt §6 "Hộp chờ duyệt" của sổ. KHÔNG gửi bí mật/dữ liệu người chơi.
