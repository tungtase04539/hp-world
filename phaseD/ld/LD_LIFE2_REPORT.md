# LD-LIFE2 — Thú vui phố Cảng

Ngày: 25/10/2026. Nhánh: `d-ld-life2`, gốc `tonghop`. Chỉ làm trong worktree, không push/phát hành.

## Đã làm

- **Câu cá:** Sáu chỗ ngồi bờ sông được neo bằng tọa độ mapdata/terrain: Tam Bạc, Cấm và Lạch Tray; từng chỗ ở trên đất khô và hướng dây câu vào nước thật. Khi đứng sát chỗ câu, nhân vật ngồi xuống theo pose chung để trò chuyện gần với người khác. Không có chỗ câu ở hồ cảnh quan; app có biển nhắc nhẹ. Cần/mồi mua ở chợ Tam Bạc. Máy chủ giữ thời điểm phao cắn, cửa sổ giật và lượt kéo, tiêu hao mồi, quyết định cá, ghi vào túi. Bốn ID nguyên liệu ổn định ở `js/shared/life2.js`: `fish_ca_doi`, `fish_ca_ro_phi`, `fish_ca_chep`, `fish_ca_bong`. Cá bán ở chợ qua sổ cái D1, trần 12.000 đồng/ngày Việt Nam. LD-QUAN/C2 dùng `app.get('life2').consumeFish(q,accountId,fishId,quantity)` trong giao dịch idempotent của QUAN.
- **Thả diều:** Ba kiểu tự vẽ, mua ở chợ; thả chiều 14–18 giờ game khi env5 có gió và trời ráo tại quảng trường/bãi ven sông. Giữ dây bằng thanh kéo; độ cao và độ lệch theo gió có quán tính nhẹ. Máy chủ lưu trạng thái diều sống 12 giây; client hỏi thưa 3,5 giây và chỉ vẽ diều gần (≤220 m).
- **Check-in:** Mười điểm có dấu nhỏ trong lớp Sưu tầm của map2. Trong bán kính 12 m có gợi ý khung hình, ghi dấu thành tựu; Tam Bạc đêm cần giờ đêm. Nút ảnh mở D4; ảnh lưu cục bộ trong D4 và không tải lên dịch vụ.
- **Điện thoại/solo:** App `thu-vui` hiện cả ở PUBLIC_SOLO. Solo lưu tiền, đồ, cá, dấu bằng `localStorage`; ba nhân vật thủ tục tạo cảnh ở bờ câu và bãi thả. Online dùng `game.life2_*` qua runner migration `148_life2.sql`; RLS/revoke khóa bảng khỏi client, API xác thực và kiểm vị trí đã chấp nhận trên server. Không có truy vấn DB trong game tick.

## Kiểm tra

- `node --check` các module sửa: đạt.
- `server/test/life2.test.js`: 2 bài qua, gồm hai tài khoản online thấy cùng diều, dấu riêng, giới hạn vị trí, câu/cá/bán và replay idempotent.
- `server/test/life2_http.test.js`: HTTP + WebSocket thật trên cổng 10061/10062 với hai client cùng kết nối, mua diều, thấy diều gần nhau, từ chối diều không sở hữu và giữ dấu riêng: đạt.
- `tests/life2.test.mjs`: kiểm ID và bờ sông.
- `tests/pages` + `tests/wave7*.test.mjs`: 79 đạt, 1 bỏ qua, 0 trượt (Windows `ESBUILD_WORKER_THREADS=0`, không deploy).
- `tests/net` với loader: 419/421 đạt; hai ca đo vi hiệu năng hiện có (`nametags` cấp phát và `roadprobe` 2 µs) trượt khi máy chạy nhiều QA song song. Chạy riêng `nametags` lần sau đạt 7/7; `roadprobe` còn 2,379 µs trên ngưỡng 2 µs, không liên quan mã gói này.
- `tools/qa/life2_review.sh`: cổng 10060, gpulock, diag full/lite, ảnh ba hoạt động và `quick_review.html` ở `C:/Users/Admin/hp-world-work/phaseD/ld/life2-evidence-dgpu`. Lượt ảnh cuối kiểm vật thể cần/diều trong scene, tự thu diều khi đổi sang check-in; 12/12 ảnh, 0 lỗi.
- Diag full và lite bằng SwiftShader sau khi phục hồi asset từ nhánh `assets-storage`: 0 lỗi JS, 0 lỗi thực thể. Các tệp GLB/PNG phục hồi chỉ phục vụ QA tại worktree, không nằm trong commit.
- Diag full và lite trên iGPU Radeon 890M: 0 lỗi JS và 0 lỗi thực thể.
- `npm test` toàn máy chủ thuộc SO-9 theo phân công; lượt chạy ở nhánh này đã dừng để tránh cạnh tranh tài nguyên. Bài test mới của gói chạy riêng và đạt.

## Nối nhánh và giới hạn

- C2 cần gắn `life2` API vào máy chủ sau merge, giữ nguyên fish IDs. LD-QUAN cần dùng `consumeFish` trong giao dịch QUAN; chức năng nấu chưa thuộc gói này.
- N4 hiện bị giới hạn `qaOnly` trong nhánh nền, vì vậy phố demo dùng ba nhân vật thủ tục cùng rig nhân vật đang có. Khi N4 bật cho bản công khai, C2 có thể thay ba vai này bằng vai N4 tương ứng.
- Đồng bộ diều dùng HTTP polling gần người chơi thay vì kênh realtime riêng; với nhiều diều trong vùng, máy chủ giới hạn tối đa 40 bản ghi mỗi lần đọc.

## Khung hình khu hoạt động

Chụp trên RTX 4060 Laptop (ANGLE D3D11), 1366×768, giờ game 15:59, thời tiết gió mùa lạnh. `__hp.tier` full = 3, lite = 1; `__hp.gpu` xác nhận NVIDIA GeForce RTX 4060 Laptop GPU. Mẫu 2 giây tại bờ câu, quảng trường thả diều và điểm ảnh lần lượt là **59 / 60 / 59 FPS** ở full, **60 / 60 / 61 FPS** ở lite (61 do làm tròn mẫu ngắn). Đây là mẫu tại vị trí, không đại diện cho FPS toàn bản đồ. Diag full/lite trên Radeon 890M cũng đạt 0 lỗi JS và 0 thực thể lỗi.

Ảnh từng hoạt động và [tờ xem nhanh](C:/Users/Admin/hp-world-work/phaseD/ld/life2-evidence-dgpu/quick_review.html) nằm ngoài worktree ở `C:/Users/Admin/hp-world-work/phaseD/ld/life2-evidence-dgpu/`; `result.json` lưu tier, GPU, FPS và lỗi chụp.
