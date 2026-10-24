# N2 pilot — Phượng Đỏ (nam + nữ)

> **B2 hiện hành (24/10/2026): cách B, đủ 8 bộ × nam/nữ × full/lite.** Xem [B2_RESULT.md](B2_RESULT.md), [B2_INTEGRATION.md](B2_INTEGRATION.md), [wardrobe.json](wardrobe.json). Chủ dự án đã thay lựa chọn C của pilot. Các lệnh C bên dưới chỉ mô tả lịch sử A3, không dùng cho B2.

Phạm vi: thử **B Retexture trên N1** và **C lớp trang phục riêng trên N1**. Không nối game, không push/phát hành. Không tái sinh đầu người bằng image-to-3D: hình học mặt/vóc và khung N1 là ràng buộc cứng. A dựng lại cả người không phải một lượt đã chạy trong thí điểm này.

Dữ liệu và bằng chứng nặng nằm ngoài Git tại `C:/Users/Admin/hp-world-work/char/n2/`; ảnh/video giao ở thư mục cha `char/`. N1 gốc Meshy là nguồn, không phải các bản MakeHuman/hình học thủ tục khác trong repository. `source/manifest.json` pin snapshot GLB, vì nguồn dùng chung có thể được tác tử N1 sửa song song.

## Quy trình đã thử

**B:** Meshy retexture 4K cho từng GLB N1 với ảnh front crop từ concept đã duyệt, `meshy-7`, PBR và giữ UV. 10 credit/người. Meshy bỏ skin/animation và weld vertex trong GLB trả về. Không dùng mesh đó làm bản cuối. `prepare.py` chứng minh UV không sai khác và multiset tam giác UV bằng nhau; chuyển vật liệu sang GLB N1 gốc. B raw để thấy ảnh hưởng repaint lên mặt. B sửa dùng nguyên vật liệu N1 cho các tam giác có ảnh hưởng đầu/cổ/bàn tay. Tọa độ, normal, UV và mọi trọng số có tác dụng giữ nguyên; chỉ chuẩn hóa joint index ở slot weight=0 nếu nguồn có cảnh báo này.

**C:** Blender dựng riêng thân áo ngoài thêu, hai tay áo dài, bốn tà trước/sau có khe giữa và đai eo. Lớp mới giữ riêng đối tượng, nhận các nhóm xương N1 hiện hữu. Không thêm xương, không remesh thân người, không dựng lại đầu. Texture lớp thêu lấy pixel từ concept chính thức; vật liệu thân nền từ B. Tà áo theo từng chân, không hàn kín giữa hai đùi. Đây là phép thử lớp áo có skin, chưa phải mô phỏng vải.

Nam đã có 10 clip; nữ gốc có 9. Thêm `WaveHello` (#28) trên chính rig nữ cũ, 3 credit. Khi ghép clip, đối chiếu node theo tên và rest transform; dung sai 0,001 đơn vị nguồn centimet cho sai số export, không chuyển động giữa hai rig nam/nữ khác tỉ lệ.

## Tái lập

Đọc `CLAUDE.md`, `KNOWLEDGE.md` và `meshy/MESHY_NOTES.md` trước. Python cần NumPy và Pillow; Blender 5.2, Node và ffmpeg có sẵn trên máy. Không cài thêm trọng số/phần mềm. Không sử dụng OpenAI image, chi phí ảnh mới 0 USD.

1. `python tools/char/n2/references.py`, rồi `node tools/char/n2/api.mjs retexture` — cache/archive được ưu tiên; cấm tự gửi lại POST bất định.
2. `node tools/char/n2/api.mjs female-motion` — chỉ bổ sung clip thiếu, có cache.
3. `python tools/char/n2/prepare.py` — dùng snapshot N1 đã pin.
4. `bash tools/char/n2/model.sh male` và `bash tools/char/n2/model.sh female` dựng lớp áo rồi ghép lên N1/B gốc bằng `assemble.py`. Chỉ lấy geometry trang phục từ Blender; giữ thân, rig và animation gốc trong bản cuối.
5. `bash tools/char/n2/cpu_static.sh` dựng ảnh tĩnh bằng Cycles CPU 8 samples/8 threads. `bash tools/char/n2/video_render.sh` dựng video Eevee qua khóa dGPU. `review.sh` là lựa chọn dựng cả ảnh và video qua dGPU khi có lượt trống. CPU không mở GPU renderer/Chrome/server; mọi renderer GPU qua `gpu.sh` → gpulock.
6. Khi GPU bận lâu, `bash tools/char/n2/cpu_motion.sh female` dựng dự phòng vào `female_C_cpu/`: Cycles CPU 4 samples, tắt GPU tracing/denoising, 384×576. Dùng `python tools/char/n2/deliver.py --cpu-female` để chọn nguồn này; MP4 480×720 là bản phóng từ kích thước gốc đã ghi, không phải render native 720p.
7. `node tools/char/n2/validate.mjs` và `python tools/char/n2/identity.py`.
8. `python tools/char/n2/deliver.py compare` và `python tools/char/n2/deliver.py` (hoặc tùy chọn CPU nữ trên), rồi `python tools/char/n2/qa.py` để kiểm giải mã toàn bộ MP4 và lưu SHA.

Trước tải lớn kiểm `Get-PSDrive C`, phải còn trên 45 GB. Ledger API riêng `char/n2/spend.jsonl`, runCap=250; key chỉ đọc từ `.meshy/key` qua client hiện hữu. Chạy nhiều nhất hai task N2 đồng thời ở lượt thực tế, dưới trần ba. Không dùng cổng game. Renderer không mở Chrome/server.

## Nguồn chính thức đã đối chiếu

- https://docs.meshy.ai/en/api/retexture
- https://docs.meshy.ai/en/api/animation
- Bảng giá và quy tắc lưu trữ: ghi chú dự án `C:/Users/Admin/hp-world-work/meshy/MESHY_NOTES.md`.

Kết luận hình ảnh, kết quả đo và dự toán cuối cùng ghi trong `RESULT.md`, sau khi xem render thực.
