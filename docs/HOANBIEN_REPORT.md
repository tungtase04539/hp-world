# HOANBIENF — Hồ An Biên

Bản báo cáo đang được hoàn tất cùng kiểm thử sau commit. Đã triển khai runtime, không gộp nhánh docs-only `fix/HOANBIEN`.

- Nhánh: `fix/HOANBIENF`; BASE noibo ghim: `c005dfef368b74114ed5f1624a7996a3b0209784`.
- Evidence riêng: `C:/Users/Admin/hp-world-work/jobs-out/HOANBIENF`; ảnh riêng chỉ đọc từ `jobs-out/PHOTOREF_1411/ho_an_bien/`.
- Lane laptop Windows, Chrome hệ thống, GPU NVIDIA RTX 4060 qua D3D11; không dùng SwiftShader. Không cài package, không push/phát hành, không sửa mapdata/KNOWLEDGE/queue/deps.

Đã cung cấp `hoanbien.js`, `hoanbien_site.js`, `hoanbien_materials.js`, module/budget/target mặc định và hai test geometry/integration. Site dry bám 268,44 m bờ tây của đúng hồ `r18133682`, giữ nguyên 112 đỉnh và lỗ đảo 11 đỉnh. Có 96 khoang, 97 trụ, đá kè, lan can thoáng, granite/inset, chuyển gạch đỏ/cỏ, hố cây khoét thật, viền đá nhạt, cột cầu trắng, đèn đường bạc, cây ô tán đáy phẳng, cây chống ba cọc, trúc đào và sơn xe đạp/mũi tên. Hình học và cây đều gộp tĩnh, không thêm đèn, chữ biển hoặc callback mỗi frame.

Global cap trong BASE đã là T3 **340000**, T1 **142000**; giữ nguyên. Allocation riêng **14000/5000 tris, 6 calls**. Đếm cuối **7647/4739 tris, 5 calls**; all-module **304465/133585** chưa cộng flame. A11/NX142 giữ nguyên assertions upstream, opt-in, flame và HVT riêng; chỉ thêm nhánh/delta Hoanbien.

A1 hiện xanh **17/17**, gồm bốn tier, pixel/UV, buffer/index/normal, hình thái, capsule/rail, terrace/foot contact và sáu mutant. Cùng test/loader trên BASE tạo đỏ ngữ nghĩa **13 fail / 4 pass**, không dựa vào lỗi import/thiếu file. Browser worker cold/cache và fallback đã so khớp buffer, pixel, terrace, collider. A11/NX142 **18/18**. Release subset đúng dependency path **62/62** trên cả BASE và candidate; brand grep cả hai exit 0. Pages đang đối chiếu tiếp sau commit; lượt BASE có lỗi source-context ở :175/:449 và timeout NX106 dưới tải.

Các điều kiện chưa đạt: chưa có bốn cặp photo/world đã đo cho từng camera trước build, nên không có residual <=5% hợp lệ. Các camera chỉ là seed được ghim trước sửa runtime; không coi là hiệu chuẩn. Đồ thị dispatcher đọc-only vẫn có `RGBUILD2 -> HOANBIEN`, trái điều kiện tách dependency; chưa sửa ngoài write set. Ảnh/đo GPU và selector cuối sẽ được bổ sung vào bản báo cáo hoàn chỉnh.

## HOANBIEN (2026-11-14)

Phải kiểm support bằng đường đi thực `footSurfaceY` cùng `decks.yAt`, không dùng `topAt` với tham số thứ ba nhầm thành yRef. Core bỏ qua terrace thấp hơn ground +0,30 m: mặt lát của module dùng +0,35 m, nối vỉa hè hiện có bằng bước +0,10 m. Sơn lấy mặt đường live (bao gồm rank offset) rồi cộng 0,009 m. Kiểm worker/cache cần so pixel và buffer thật, không chỉ số triangle hoặc metadata.

STATUS: NO-GO: chưa đạt hiệu chuẩn ảnh và điều kiện đồ thị dependency; đang hoàn tất kiểm chứng cuối
