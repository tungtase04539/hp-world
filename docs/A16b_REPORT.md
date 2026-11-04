# A16b — HLOD gộp theo vòng/sector (hoàn tất ghi nhận ở A16bF)

Bản A16b đầu tiên gộp các ô HLOD thành nhóm dùng chung vật liệu, nhưng đã đưa khoảng cách camera vào mask bàn giao BUILD_RADIUS và cắt cả terrain theo TIER 1. Review GPU thật phát hiện mất thành phố tại camera `(1300,60,0)` nhìn đông, nền xám/đen và mất tháp/đèn xa. A16bF khôi phục mask từ gốc thế giới, giữ terrain, đổi tier fog sang blend màu sương và giữ proxy cao. Bằng chứng, bảng call và kết luận cuối được cập nhật ở [A16bF_REPORT.md](A16bF_REPORT.md).

## Thiết kế đã triển khai

- Bốn vòng quanh camera: 0–800, 800–1600, 1600–2400, 2400–5200 m; mỗi vòng tám sector có trục chính ở giữa sector. Tâm ô 1 km quyết định nhóm. Worker cache nguồn giải mã, dịch về tọa độ thế giới rồi gộp position/normal/color; không sinh lại dữ liệu địa lý.
- Một atlas `DataTexture` 4×1 RGBA (16 byte, không texture ngoài repo) và một vật liệu Lambert chung. Màu đỉnh vẫn giữ màu nguồn, atlas chỉ thêm sắc nền nhỏ. Bộ đệm UV thêm 8 byte/đỉnh; `aHorizonCore` 1 byte/đỉnh.
- TIER 0 giữ vòng 0, trần 8 nhóm; TIER 1 giữ ba vòng đầu, trần 24 nhóm; TIER 2/3 giữ bốn vòng, trần 32 nhóm. Trần nguồn 24/64 ô giữ nguyên. Terrain và cầu/cảng là các lượt vẽ riêng, không nằm trong trần **nhà HLOD** 32.
- Thay nhóm nguyên tử: tạo đầy đủ nhóm mới trước khi bỏ/dispose nhóm cũ, không có frame chỉ hiện nửa bộ. Signature gồm ô + sector + chế độ lọc landmark; không tái merge khi signature không đổi. Không làm crossfade chồng hai bộ (mục tùy chọn), tránh nhân đôi draw call.
- Mask `hf` bàn giao từ gốc: nhà 1598–1620 m, terrain 1598–1680 m bù với ground_local. Dải tier fog đo từ camera, chỉ áp nhà TIER 1 trong 1800–2400 m. Core/landmark giữ dưới sương vật lý; terrain và raster đèn mái xa không bị tier fog loại.
- A16bF dùng các slot còn dư trong cap 24 ô cho tam giác của khối cao ≥80 m ở ô lân cận đến 3200 m, gộp vào vòng 2. Không nới cut nhà thông thường; không thêm mesh/material/layer texture cho đèn.

## Kiểm chứng và giới hạn

Checkpoint A16bF `086e7b6`: bộ yêu cầu 23/23 đạt, nhóm HLOD mở rộng 35/35 đạt, J10 và CITYX test không sửa. Full suite: 1352 ca, 1329 đạt, 11 lỗi nền, 12 skip. Mỗi tệp lỗi đã được chạy riêng trên snapshot gốc và trượt cùng tên/nguyên nhân; log và chi tiết ở báo cáo A16bF.

Không có bằng chứng ảnh thành công cho lượt A16b đầu (theo review: `shots:[]` sau timeout 30 s); không dùng lượt ấy để khẳng định art/performance. Vòng A16bF có harness 640×360, timeout 180 s, retry một lần khi timeout, lưu JSON sau mỗi ảnh và trả nonzero khi thiếu ảnh/lỗi runtime. Các kết quả mới chỉ là chức năng/cấu trúc trên CPU SwiftShader, không đo FPS.

Bằng chứng sau sửa gồm 20 ảnh: `horizon_SW`, `horizon_sea_NE`, `street_caudat_fwd/back`, `edge_east` × TIER 1/3 × ngày 10h/đêm 21h. Mỗi ảnh có nguồn/camera ở `quality/after/t1.json`/`t3.json`; ảnh ghép và provenance ở `quality/index.html`/`pairs.json`. Chi tiết mẫu thô trong báo cáo A16bF.

| Góc | Δ HLOD TIER 1 ngày/đêm | Δ HLOD TIER 3 ngày/đêm |
|---|---:|---:|
| edge_east | 7 / 7 | 10 / 10 |
| horizon_SW | 5 / 5 | 8 / 8 |
| horizon_sea_NE | 4 / 4 | 8 / 8 |
| street_caudat_fwd | 7 / 7 | 10 / 10 |
| street_caudat_back | 3 / 3 | 6 / 6 |

Trung vị ba cặp hide/show nhóm `horizon_hlod` ngay sau pass scene, trước hậu kỳ; không gồm terrain/cầu/cảng. Tối đa 12 nhóm cư trú TIER 1 và 20 nhóm TIER 3 trong bộ góc đã chụp. `__hp.tier` 1/3, `__hp.gpu`=`ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`. Đây là số call cấu trúc, không phải kết luận hiệu năng GPU.

Mục night-windows tùy chọn **không triển khai**: giữ mask đèn `lamp` hiện hữu cho nhà/terrain; không thêm atlas cửa sổ, animation hay texture. TIER 3 trong hộp dùng hình học/shader tier 3 với asset lite được ánh xạ cho URL full thiếu; chưa chứng nhận asset full hay chất lượng/performance GPU thật.

Snapshot Git do hộp cung cấp là `33f2b04`, không chứa ref `rv/A16b`, commit `4c00246b`, `noibo`/`211a4018` hoặc đặc tả `phaseD/jobs/A16b.md`. Vì thế không thể chạy lại noibo hoặc kiểm chính xác allowlist của bản spec thiếu. Chỉ sửa các module horizon sẵn có, test A16b và tài liệu được task hiện tại cho phép; không sửa CITYX, mapdata, asset hay test J10.

Tự phê bình: A16b đầu chưa phân biệt hệ quy chiếu của mask và sương, chưa có camera lệch tâm trong test shader, chưa có ảnh hợp lệ mà đã thiếu báo cáo. A16bF sửa các điểm ấy nhưng không thể thay ảnh tham chiếu GPU thật bằng chứng nhận GPU thật mới; các góc noibo còn thiếu phải được đối chiếu ở máy chủ có lịch sử đầy đủ.

STATUS: NO-GO: đã sửa và kiểm trong hộp; còn thiếu đối chứng noibo 211a4018/spec gốc, GPU thật sau sửa và asset full để nghiệm thu toàn bộ.
