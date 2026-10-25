### LD-LOAD (25/10/2026) — tải gần, retry hữu hạn, số tải trung thực

- BASE cố định `4c29ddead7a2229ed9ee2b3f1d4bd85d262fd481`; chi tiết `docs/ld/LOAD.md`, kết quả cuối ở `phaseD/ld/LD_LOAD_REPORT.md` ngoài repo.
- `assets.js`: preload 320 m/data 220 m quanh entryPoint; giữ preload bắt buộc, model thủ tục/IP policy/collider/place/readiness. Pool theo LITE, không theo touch/mobile. Hint kể cả model defer được dùng lại; request in-flight khử trùng, lỗi không bị cache; timeout sau 60 s không tiến triển (reader đặt lại theo chunk có dữ liệu, cả worker/fallback), worker chết chuyển fallback, retry 3 lượt/bản với backoff 2/8 s, lite→full giữ nguyên. Nhường task trước parse GLB.
- `boot.js` chỉ nhận status; không đổi chuỗi finish của main. Byte status là body GLB hoàn tất, không tổng byte hoặc transfer. `firstload.js` ghi danh mục GLB tải dần theo MiB (assetsizes chia 1024²); profile cũ/một GLB cache không chứng minh cache đủ/đúng SHA.
- QA bằng HTTP local không gzip, browser context sạch/SW blocked/cache disabled, body khác response transfer, ghi SHA/source hash/TIER/GPU. Mốc playable phải xác nhận W thật dịch nhân vật sau đóng nhắc xoay máy/hội thoại, không chỉ chờ title ẩn. Không có quiet window thì chỉ nhận functional, không chứng nhận cổng giảm 15%.
- Test riêng kiểm entry/quality/data, defer→stream, dedup nhưng giữ place riêng, retry hết lượt, worker treo/chết, cache hỏng và không mở Bắt đầu sớm. F-LD-LOAD thêm 4 ca đồng hồ ảo cho body chậm/đứng trên worker/fallback; cập nhật hai kỳ vọng entrypoint cũ theo LD được duyệt, giữ kiểm thứ tự entry và model bắt buộc. Báo mọi lỗi và đối chiếu BASE trong báo cáo.
- Không push/deploy/cloud hay đổi hợp đồng server/solo/phone; C2/owner quyết demo. Revert commit gói để rollback trước phát hành.

Mảnh nhật ký theo ngoại lệ LD_PLAN.md: người gộp duy nhất chép nguyên mục này vào KNOWLEDGE.md §10, giữ nhật ký các gói khác; job LOAD không sửa KNOWLEDGE.md chung.
