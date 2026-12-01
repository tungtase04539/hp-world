# Kết quả thí điểm N2 — Phượng Đỏ, nam + nữ

> **Quyết định mới 24/10/2026:** chủ dự án chọn **B**, thay kết luận C bên dưới. Nội dung A3 này giữ làm lịch sử thí điểm. Gói sản xuất 8 bộ theo B, Phượng Đỏ B là bản chính: xem [B2_RESULT.md](B2_RESULT.md) và [wardrobe.json](wardrobe.json).

**Chọn cách C: lớp trang phục riêng trên N1, dùng lại rig và clip N1.** Retexture chỉ dùng để chuẩn bị vật liệu bên trong quy trình C. Hai cách đã thực chạy là B (đổi vật liệu trên N1) và C (thêm hình học trang phục có skin), cho cả hai giới. Đây là kết luận về quy trình; mẫu C còn các lỗi cắt may/độ rủ bên dưới.

## Chất lượng, danh tính và chi phí

| Kết quả thực | Hình dáng trang phục | Giữ mặt N1 | Rig/chuyển động | Chi phí N2 |
|---|---|---|---|---:|
| B raw — Meshy Retexture 4K | Vẫn là áo khoác ngắn/quần của N1; không thể sinh tà dài | Không đạt: tóc/da/mắt bị repaint, nhìn rõ ở cột face | API bỏ skin/animation; chỉ lấy vật liệu để dùng lại rig gốc | 10/người = 20 |
| B khôi phục đầu/cổ/tay | Như B raw, không khớp dáng áo dài Phượng Đỏ | Đạt về dữ liệu: vùng danh tính dùng nguyên PBR N1 | 24 xương, 10 clip/người từ N1 | +0 |
| C — 8 lớp áo có skin | Có thân áo thêu, hai tay dài, bốn tà có khe, đai eo; gần dáng concept hơn B | Đạt: đầu/tóc/thân N1 giữ nguyên tọa độ, UV, PBR và trọng số có tác dụng | Một skin 24 xương dùng chung cho thân và lớp mới; 10 clip/người | +0, dùng vật liệu B đã mua |
| Bổ sung chuyển động nữ | N1 nữ có 9 clip; thêm WaveHello #28 trên rig nữ cũ | Không đổi đầu/thân | Thêm 1 clip riêng; không chuyển clip nam sang rig nữ | 3 |
| **Tổng thực chi pilot** | 3 task Meshy thành công | | Không mua rig mới | **23/250 credit; ảnh mới 0/3 USD** |

C dùng **36.492 tam giác/người**, tăng 6.592 so với N1 29.900. Mỗi GLB C có một skin, 24 joints, 10 clip, 9 mesh / 10 primitive. GLB nam 41.689.636 byte, nữ 47.361.428 byte; giữ bản chất lượng nguồn, chưa làm LOD hoặc tối ưu tải web.

B raw và B khôi phục là cùng một cách B ở hai bước xử lý, không đếm thành hai cách độc lập. C dùng hình học mới, không coi việc chỉ khôi phục mặt của B là một phương pháp khác. API B dùng front crop; không khẳng định đó là Retexture multiview tốt nhất. Giới hạn không đổi được dáng lưới vẫn khiến B không phù hợp bộ áo dài này.

## Bằng chứng giữ N1 và dùng chung chuyển động

Nguồn pin tại `C:/Users/Admin/hp-world-work/char/n2/source/manifest.json`. Thư mục N1 dùng chung đã thay đổi trong khi tác tử khác làm việc, nên mọi đối chiếu sau đó dùng snapshot này. Texture Retexture được đối chiếu với snapshot: sai lệch UV **0**, multiset tam giác UV trùng nhau dù Meshy weld các đỉnh trùng và bỏ skin.

`identity.py` đối chiếu cả snapshot chưa chỉnh và bản N1 kiểm tra:

- POSITION, NORMAL, UV, WEIGHTS gốc khớp chính xác; JOINTS có weight > 0 khớp chính xác. Chỉ chuẩn hóa padding joint index ở weight=0 nếu cần bỏ cảnh báo validator; không thay đổi biến dạng.
- C giữ nguyên cả prefix binary gốc, bao gồm ảnh PBR N1; không dùng mặt sinh lại hoặc chiếu ảnh chân dung mới. Các tam giác đầu/cổ/bàn tay vẫn dùng material N1.
- C giữ nguyên skin và toàn bộ mảng thời gian/giá trị keyframe của bản đối chiếu. Rest matrix của mọi xương so với N1: sai khác **0**. Đối chiếu tập tọa độ thế giới thân N1: sai khác **0** ở độ phân giải 1 µm; các mảng vị trí thân còn được kiểm bằng so sánh số chính xác.
- Bản đối chiếu nữ thêm đúng một clip vào 9 clip gốc. Nam có Idle, Walk, Run, Wave, Phone, SitDown, Sit, Stand, Pocket, WalkHappy; nữ có Idle, Walk, Run, Wave, Phone, SitDown, Sit, Stand, HairTuck, WaveHello. Hai biến thể walk/wave là clip nguồn khác nhau, không phải đổi tên một clip để đủ số lượng.
- Tất cả 8 GLB đối chiếu N1/B raw/B/C × nam/nữ qua Khronos validator **0 errors / 0 warnings**. Chỉ số này chứng minh cấu trúc GLB, không chứng minh không xuyên vải.

Bản cuối C được ghép bằng `assemble.py`: chỉ thêm geometry/UV/weights/material của trang phục từ Blender vào B gốc, đổi JOINTS theo tên xương. Không xuất lại thân/rig/animation N1 để làm nguồn cuối. Dung sai bind từ Blender chỉ áp dụng cho việc nhận lớp áo; skeleton và inverse-bind N1 dùng trong GLB cuối vẫn nguyên gốc.

## Kiểm hình và giới hạn chất lượng

Ảnh so sánh có front / 3/4 / back / face cho cả hai giới, cùng camera, ánh sáng và Cycles CPU 8 samples. B raw cho thấy việc repaint làm đổi cảm nhận gương mặt. B khôi phục và C giữ mặt/tóc N1. C có tà dài, B chỉ đổi màu trên áo khoác ngắn.

Đã sửa lỗi UV thân/vạt nữ lấy trúng bàn tay đang chắp trong concept: dùng vùng vải không có tay, cập nhật nguồn dựng và dựng lại bằng chứng cuối. Cần nhớ Blender UV V từ dưới lên, glTF V từ trên xuống; không áp phép lật hai lần khi sửa GLB.

Các điểm chưa đạt mức thành phẩm:

- Cổ áo vẫn lộ cấu trúc áo khoác nền N1, có mảng áo nền lộ gần nách; cần may lại neckline/armhole và mask phần áo cũ bị che. N1 là mesh đã mặc đồ, không phải thân trần sạch để mặc mọi kiểu trang phục.
- Thân áo còn dạng fitted shell, cổ tay cứng; bốn tà theo xương chân nên trông tách/cứng khi bước rộng. Không có mô phỏng vải hoặc xương phụ; chưa kiểm hết góc nhìn và mọi thời điểm trong toàn bộ clip dài.
- Giữ tóc N1; chưa dựng hoa cài tóc, lớp choàng mỏng và phần đuôi kéo đất của concept nữ. Quần/giày nền giữ lưới N1, chưa thành các món tháo rời độc lập.
- Video là preview hai giây mỗi clip, có thể giữ khung cuối khi clip nguồn ngắn hơn; GLB chứa clip đầy đủ. Không có đạo cụ ghế/điện thoại trong asset. Chưa đo hiệu năng trong game, chưa nối game.
- Có khung motion đi xuống dưới sàn vài centimet trong tập điểm đánh giá; không tuyên bố đã xử lý ground contact hoặc sạch mọi giao nhau của quần áo. `QA_SUMMARY.json` ghi min-Z thực tế theo giới.

Giữ danh tính và dùng chung rig/clip **đã chứng minh**; độ sát concept, độ rủ và xử lý va chạm **còn cần hoàn thiện**. Chọn C làm nền sản xuất bảy bộ vì nó giữ ràng buộc N1 và thay được silhouette; không chọn việc sinh lại cả người để đổi trang phục.

## Tệp bàn giao và dự toán

- `C:/Users/Admin/hp-world-work/char/n2_pilot_compare.jpg`
- `C:/Users/Admin/hp-world-work/char/n2_PhuongDo_dong_tac.mp4` — nam/nữ đặt cạnh nhau; thêm bản MP4 riêng từng giới cùng thư mục.
- `C:/Users/Admin/hp-world-work/char/n2/male_C.glb`, `female_C.glb` — bộ được chọn; bản B/raw/N1 và archive API cũng giữ trong `n2/`.
- `n2/QA_SUMMARY.json`, `identity_audit.json`, `validation.json`, `video_sources.json`, `budget.json`, `spend.jsonl` — hash, kiểm tra thực và chi phí. URL có chữ ký/task receipt chỉ ở archive ngoài Git.

Dự toán chi tiết: [ESTIMATE.md](ESTIMATE.md). Bảy bộ / 14 nhân vật: **140 credit cơ sở, 180 có dự phòng**, ảnh mới **0 USD** với concept sẵn có; **29–50 giờ công** ước lượng để cắt may và QA, chưa phải số đo/cam kết. Không mua lại rig hoặc 140 clip. Tổng lý thuyết kể cả pilot 23 là 163 cơ sở / 203 có dự phòng; thí điểm này chưa tạo bảy bộ còn lại.

Mọi renderer GPU qua `gpu.sh` → `tools/qa/gpulock.mjs`; ảnh tĩnh/fallback Cycles đặt CPU và tắt GPU denoising, không mở Chrome/server. Không push/phát hành. Chỉ đóng tiến trình thuộc N2; không tắt Chrome/server của tác tử khác.
