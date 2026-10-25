# Quét lỗi hình ảnh toàn khu chơi

Chạy từ gốc worktree trên máy QA Windows (Chrome hệ thống, Python + Pillow + NumPy, playwright-core theo `tools/qa/pw.mjs`):

```sh
HPW_GPU=dgpu node tools/qa/gpulock.mjs run --gpu dgpu -- C:/Progra~1/Git/bin/bash.exe tools/qa/sweep/run.sh scan
python tools/qa/sweep/analyze.py C:/Users/Admin/hp-world-work/phaseD/qasweep
HPW_GPU=dgpu node tools/qa/gpulock.mjs run --gpu dgpu -- C:/Progra~1/Git/bin/bash.exe tools/qa/sweep/run.sh diag
```

Chỉ cổng 10150–10159; mặc định 10150. Đổi `SWEEP_PORT`, `SWEEP_OUT` nếu cần. `scan --limit 1 --quality lite` là smoke; dùng thư mục riêng cho smoke. Quét nối tiếp hai quality, một Chrome mỗi lần, nhả GPU và đóng Chrome trong finally; `.sh` dừng server của mình bằng trap. Khởi động lại cùng output sẽ bỏ qua view đã ghi JSONL.

Điểm bị footprint chặn được dời tới vị trí công cộng gần nhất ≤90 m, kiểm vòng trống 0,7 m; giữ cả tọa độ yêu cầu và tọa độ chụp trong `*-prepared-plan.json`. Điểm chưa tìm được chỗ đứng có `blockedView:true`. Đặt tệp `STOP` trong output để dừng có cleanup ở ranh giới view; bỏ tệp trước khi resume. `source-hashes.json` ghi hash nguồn game và probe tại đầu lượt.

`finish.sh` chạy tuần tự ảnh trước/sau, chụp cận nghi vấn trong `uv-targets.json`, `live` 150 điểm/quality có giao thông thật, diag lite/full, phân tích ảnh và lint biển. `coverage.html` chứa toàn bộ view có bộ lọc; `quick_review.html` chọn tối đa 40 nghi vấn, không tạo lỗi giả để đủ 40.

Kiểm lại lỗi sinh xe ở 7 góc, cùng camera/ngày/đêm/full/lite, với code trước sửa đọc từ git:

```sh
SWEEP_PORT=10151 SWEEP_TRAFFIC_REV=a25587e7 HPW_GPU=dgpu node tools/qa/gpulock.mjs run --gpu dgpu -- C:/Progra~1/Git/bin/bash.exe tools/qa/sweep/run.sh review --phase before
SWEEP_PORT=10151 HPW_GPU=dgpu node tools/qa/gpulock.mjs run --gpu dgpu -- C:/Progra~1/Git/bin/bash.exe tools/qa/sweep/run.sh review --phase after
node tools/qa/sweep/signs.mjs
```

Kế hoạch có 584 vị trí: 316 ô lưới 150 m trên cạn, 25 địa danh trong bán kính, 125 nút giao có ≥3 đầu way, 118 điểm ven polygon nước. Hai hướng đối diện × ngày/đêm × lite/full = 4.672 view, mỗi view gồm ảnh gốc, đối chứng cùng camera, camera dịch 3 mm. Lưới dày hơn yêu cầu ~150 điểm để không bỏ các ô trong đĩa bán kính 1.580 m. Không tự sửa bản đồ hay thiết kế.

`server.py` dùng lại kiểm tra fix-lamps trước freeze/merge, nguồn mesh, asset fallback từ bộ QA hiện có. `geometry.js` đọc NaN mọi attribute và UV suy biến/kéo giãn trước khi citygen giải phóng buffer CPU. `scene.js` kiểm tra texture chưa có ảnh, emissive mạnh và mặt đứng bằng tia trên tam giác render (khác với chỉ hỏi nền đất). `run.mjs` lưu kiểm tra NPC/giao thông. `analyze.py` xếp nghi vấn ảnh trắng bão hòa, đen/hồng, chênh lệch microcamera trừ đối chứng thời gian; khử trùng theo loại và ô 35 m. `quick_review.html`, `top40.jpg`, `findings.json` nằm ngoài repo.

Giới hạn: đây là công cụ tìm **nghi vấn**, không phải chứng nhận mỹ thuật tự động. Màu đen/trắng có thể là bóng/tường, dịch camera có parallax, UV anisotropy có thể là mặt dựng/cột, tia có thể chạm bậc được chủ ý thiết kế. Chỉ sửa sau đối chiếu ảnh và nguồn. Hai hướng không thay thế panorama 360°. Actor đóng băng để so ảnh ổn định; kiểm tra giao thông đóng băng phải tái hiện lại trong lượt live. Chữ biển từ SHOP_SIGNS/nguồn Unicode được kiểm riêng; chưa có OCR tiếng Việt, không kết luận chữ render đúng dấu chỉ từ chuỗi nguồn. Vị trí lưới có thể rơi trong nhà; ảnh bị che phải đánh dấu và xem lại từ vị trí công cộng gần nhất.

Kiểm công cụ:

```sh
node --test tests/qa_sweep.test.mjs
python tools/qa/sweep/test_pixels.py
```
