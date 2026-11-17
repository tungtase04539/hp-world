# VETCAM2: công cụ thử nghiệm UV, không tự phát hành

Ứng viên 17/11/2026 **NO-GO**: chưa giữ được mật độ texel và chưa giảm speckle 80% ở mọi cự ly/ngày đêm. Không đổi pin game theo sáu GLB thử. Chi tiết và xếp hạng đủ 184 GLB ở `docs/VETCAM2_REPORT.md`.

`rank.mjs E` đọc GLB từ pin hiện tại, giữ bản nguồn trong `E/base`, dùng sampler DIAG clamp 1,5 ở 150 px/m. `prepare.mjs <nguồn.glb> <thư-mục-bake>` giải geometry và ảnh nguồn cho Blender. Không gọi Meshy.

Chạy Blender bằng executable của host, qua `node tools/qa/gpulock.mjs run --`, với `-b --python-exit-code 1 --python tools/qa/vetcam2/repack.py -- <thư-mục-bake> 8`. Mặc định không scale và không xoay đảo; nếu không vừa ô UV thì từ chối bake. `--pack-only` chỉ xuất thử layout; `--fit` cho phép giảm mật độ **để chẩn đoán**, không phải ngoại lệ nghiệm thu. Bake 2048, margin tham số theo pixel, dilation thiết lập 16. UV glTF/Blender đổi chiều V ở cả đầu vào và đầu ra.

`finish.mjs <nguồn.glb> <thư-mục-bake> <ứng-viên.glb>` yêu cầu `VETCAM2_ENCODER` trỏ tới `meshoptimizer@1.3.0/meshopt_encoder.js` do host cung cấp. Không cài/vendoring dependency vào repo. Công cụ dùng nguyên dữ liệu geometry/skin/morph/clip của GLB nguồn, chỉ đổi UV và ảnh; nén geometry lossless. BaseColor dùng WebP q88 với `EXT_texture_webp`, 2048 full/1024 lite; normal/ORM PNG giữ trần kích thước cũ. Bản Blender export chỉ là proxy UV trung gian, không dùng rig do Blender xuất lại.

`audit.mjs <base-root> <candidate-root> E/selected.json E/asset-audit.json` kiểm byte semantic theo corner, rig, morph, clip và 20 patch màu. `measure.mjs E` đo DIAG unlit ở 6/8/20 m. `margins.mjs E` đo khoảng trống raster giữa các chart (sai số một texel). Có margin/dilation cấu hình chưa chứng minh gutter thực tế của mọi map cuối đủ rộng.

`node tools/qa/gpulock.mjs run -- node tools/qa/vetcam2/native.mjs E` dùng một browser Metal, HTTP port 0, chặn mạng ngoài; kiểm TIER production thật, animation, speckle ngày/đêm với mip-zero 6×, ABBA GPU timer và ảnh/clip owner. `--perf-only` chạy riêng perf. Studio là fixture kiểm asset, không phải benchmark toàn thế giới.

`node --test tests/vetcam2.test.mjs` và cùng lệnh với `--import ./tests/net/register.mjs` chạy regression Node. `acceptance()` từ chối khi thiếu gate; unit xanh không chứng nhận các GLB đã đạt gate. Không công cụ nào push, deploy hoặc thay `ASSETS_SHA`.
