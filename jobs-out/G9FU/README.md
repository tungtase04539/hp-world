# G9FUFU — bằng chứng tier

`summary.json`: lượt **GPU thật yêu cầu**, qua `gpulock --gpu dgpu`. Hộp không có `/dev/dri`; cả bốn ca lỗi tạo WebGL context. `hardwareProof:false`; chưa có frame GPU thật.

`software/`: bốn frame **SwiftShader**, chỉ để kiểm chức năng. Đã xem ảnh tier0/2, v2 tắt/bật. Sau sửa clone giữ KIT_SHIRTS, nửa trái tier0 khớp đối chứng, nửa phải tier2 đổi màu/vật liệu. Không có lỗi JS/shader; driver vẫn FAIL vì thiếu `assets[_lite]/lechan.glb`. Không dùng các ảnh này làm bằng chứng T3 hoặc hiệu năng.

Driver sinh từ [docs/G9FU_GPU.md](../../docs/G9FU_GPU.md); báo cáo [G9FUFU_REPORT.md](../../docs/G9FUFU_REPORT.md). Log gốc, ảnh trước sửa, phone smoke và kiểm thử nằm trong `/work/evidence/g9fufu/` đi kèm lượt giao.
