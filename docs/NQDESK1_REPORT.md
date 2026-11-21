# NQDESK1 · Bàn học hai chỗ ở THPT Ngô Quyền

Trong bản sửa, P-11 có 24 bàn gỗ hai chỗ, 12 băng dài và 48 chỗ ngồi. Mặt bàn cao 0,80 m, để trống. Từ cùng góc máy ở lối cửa sổ, số draw calls giảm từ 29 xuống 27 ở tier 3 và từ 27 xuống 26 ở tier 1. Bản đối chứng là `hotfix/rel2-live` tại `e1df8c5b1`. Mã đã đo nằm ở `46183ab5a` trên `fix/NQDESK1`.

## Nguyên nhân và cách sửa

Trong dữ liệu gốc `content/nq/rooms/lop_hoc.json`, sáu hình chữ nhật `desk_01`, `desk_03`, `desk_05`, `desk_07`, `desk_09` và `desk_11` đặt mẫu `parts.desk_bow` cạnh cửa sổ. Các phần tử 12–18 và 19–25 (đếm từ 0) tạo hai đầu gỗ cánh bướm, mỗi đầu gồm ba khối trụ dẹt và bốn khối hộp. Đỉnh thùy cao tới 1,25 m, nhô 45 cm trên mặt bàn. Phần tử 26 là thanh kim loại dài 2,24 m, đường kính 25 mm, tâm ở độ cao 1,20 m, xoay 90° quanh trục Z. Thanh chạy ngang bàn ở tier 2–3 và hiện thành đường chéo trong ảnh. Những phần này thuộc mesh bàn từ lúc dựng phòng. Ghế xếp của giáo viên có mã riêng `folding_chair` và đặt trên bục. [Mô tả cũ của đầu bàn](NQCLASS1F_REPORT.md) · [Khung hình chủ dự án](/Users/macstudio/hp-world-work/promo/hen/fix2/class_frame.jpg) · [Ô 05 trong bảng ảnh](/Users/macstudio/hp-world-work/promo/hen/fix2/hen_tap1_contact.jpg)

Sáu vị trí trên chuyển sang cùng mẫu bàn với dãy bên kia. Trong mỗi dải va chạm rộng 2,30 m, bộ dựng đặt hai bản sao bàn rộng 1,13 m, cách nhau 4 cm và dùng chung băng dài. Mỗi bàn có bốn chân, một mặt gỗ ấm màu và ngăn sách bên dưới. Bố cục ba dãy dùng một bàn rộng 1,30 m cho mỗi cặp học sinh. Bàn và băng mỗi loại dùng một `InstancedMesh` gỗ. Mã phòng in sát yếm bàn và thanh đỡ băng. Chân băng nghiêng 17° chạm sàn, mặt ngồi cao 0,43 m. [Dữ liệu nội thất](../content/nq/rooms/lop_hoc.json) · [Bộ dựng lớp](../js/nq/rooms/classroom.js) · [Bố cục lớp thường](../js/nq/rooms/variation.js)

## Ảnh đối chiếu

Các ảnh là khung WebGL của game chạy cục bộ. Hai bản đều đi qua tương tác cửa thật tại D7 và dùng hành động ngồi của người chơi. Mỗi cặp ảnh dùng cùng vị trí, đích ngắm, góc mở, ánh sáng 10 giờ và khung 1440 × 900. Ở P-11, cửa ở `(-264.963, 2.08, 259.225)`. Ảnh nghiêng chụp sau khi khớp hông và đầu gối đã vào tư thế ngồi.

| Góc chụp | Bản gốc | Bản sửa |
| --- | --- | --- |
| P-11 nhìn dọc dãy bàn từ lối cửa sổ | ![P-11 trước khi sửa, các thanh nối vắt ngang mặt bàn](/Users/macstudio/hp-world-work/jobs-out/NQDESK1/E/P11-before-desks.png) | ![P-11 sau khi sửa, các cặp bàn có mặt phẳng sạch](/Users/macstudio/hp-world-work/jobs-out/NQDESK1/E/P11-after-desks.png) |
| P-11 nhìn nghiêng, người chơi tại `seat_17` | ![Hai đầu bàn cao sát mặt người đang ngồi](/Users/macstudio/hp-world-work/jobs-out/NQDESK1/E/P11-before-seated.png) | ![Người chơi ngồi trên băng, bàn gỗ hai chỗ ở phía trước](/Users/macstudio/hp-world-work/jobs-out/NQDESK1/E/P11-after-seated.png) |
| P-13 nhìn rộng từ góc cuối lớp, người chơi tại `seat_2_2_1` | ![Bố cục ba dãy ban đầu ở P-13](/Users/macstudio/hp-world-work/jobs-out/NQDESK1/E/P13-before-wide.png) | ![Mười hai bàn và băng cho 24 chỗ ở lớp ba dãy P-13](/Users/macstudio/hp-world-work/jobs-out/NQDESK1/E/P13-after-wide.png) |

## Phép đo render

Cả bốn lượt Chrome headless dùng một khe GPU qua `node tools/qa/gpulock.mjs run -- …`. Giá trị `__hp.gpu` trước và sau là `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Ultra, Unspecified Version)`. Bảng ghi `__hp.tier` và bộ đếm `renderer.info.render` ngay sau khi vẽ cảnh phòng cùng nhân vật trong ảnh.

| Phòng và góc nhìn | Tier | Draw calls trước → sau | Tam giác trước → sau |
| --- | ---: | ---: | ---: |
| P-11, lối cửa sổ | 3 | 29 → 27 | 73.922 → 72.482 |
| P-11, người ngồi | 3 | 28 → 26 | 73.908 → 72.468 |
| P-13, toàn phòng | 3 | 24 → 24 | 41.750 → 41.462 |
| P-11, lối cửa sổ | 1 | 27 → 26 | 40.303 → 39.871 |
| P-11, người ngồi | 1 | 26 → 25 | 40.289 → 39.857 |
| P-13, toàn phòng | 1 | 23 → 23 | 23.770 → 23.770 |

Khi chỉ dựng nội thất P-11, bộ đếm của kit ghi lần lượt 23, 23, 24, 24 calls ở bản gốc và 22 ở cả bốn tier của bản sửa. Trong P-13, kit cũ vẫn đếm nhóm `desk_bow` rỗng. Renderer bỏ qua nhóm có 0 instance, nên số draw calls thực tế của P-13 bằng nhau trong từng cặp ảnh.

Máy ảnh, thông số GPU, số instance, trạng thái ngồi và vị trí các khớp có trong từng lần chụp. Bốn lượt có 0 lỗi JavaScript trên trang. [T3 gốc](/Users/macstudio/hp-world-work/jobs-out/NQDESK1/E/before.json) · [T3 sửa](/Users/macstudio/hp-world-work/jobs-out/NQDESK1/E/after.json) · [T1 gốc](/Users/macstudio/hp-world-work/jobs-out/NQDESK1/E/t1-before.json) · [T1 sửa](/Users/macstudio/hp-world-work/jobs-out/NQDESK1/E/t1-after.json)

## Phòng, chỗ ngồi và va chạm

Đã dựng 32 lớp bằng `loadCampusRoom` trên cả hai bản, lần lượt ở tier 0, 1, 2 và 3. Có 19 lớp dùng băng dài cho bốn chỗ và 13 lớp dùng băng cho hai chỗ. P-11 đi qua bộ nạp riêng. P-30 Hoàng Ngọc Phách, P-31 Nguyễn Văn Linh và P-32 Văn Cao đi qua bộ nạp lớp danh nhân.

| Khối và tầng | Hai dãy, 48 chỗ | Ba dãy, 24 chỗ |
| --- | --- | --- |
| D6 trệt | P-7, P-9 | P-6, P-8 |
| D6 lầu 1 | P-25, P-27 | P-24, P-26 |
| D7 trệt | P-10, P-11, P-12, P-14, P-16 | P-13, P-15 |
| D7 lầu 1 | P-18, P-21, P-23 | P-17, P-19, P-20, P-22 |
| D8 trệt | P-1, P-3, P-5 | P-2, P-4 |
| D8 lầu 1 | P-29, P-30, P-31, P-32 | P-28 |

Cả 1.224 mục trong `seats[]` khớp bản gốc, gồm ID, tọa độ, độ cao, hướng và điểm tiếp cận. Các vùng va chạm, ô đi được và cao độ sàn trên lưới 0,25 m cũng khớp. Tại từng chỗ, tia chiếu xuống gặp mặt băng ở 0,43 m và gặp mặt bàn ngay trước chỗ ngồi ở 0,80 m. Người chơi trong ảnh P-11 ngồi tại `(1.4875, 0.43, 4.14)`, hướng 180°. Trong sáu cặp ảnh, độ cao khớp hông của người chơi chênh dưới 2 mm giữa hai lần lấy khung hoạt cảnh. [Sáu cặp máy ảnh và khớp hông](/Users/macstudio/hp-world-work/jobs-out/NQDESK1/E/pairs.json) · [Đối chứng 32 lớp](/Users/macstudio/hp-world-work/jobs-out/NQDESK1/E/rooms-before.json) · [Kết quả 32 lớp](/Users/macstudio/hp-world-work/jobs-out/NQDESK1/E/rooms-after.json)

Đã kiểm thêm 15 cửa công cộng ở tier 3. D1-1, D1-2, D4-1 đến D4-6 và phòng y tế dùng mẫu bàn thường cùng băng. Nhà thể chất dùng băng. D1-3, D1-4, D1-5, A2-1 và A2-2 dùng bộ hội trường riêng. Ở THCS Ngô Quyền, `thcsnq` dựng khối dạy học và mặt đứng bằng bộ riêng. `school_kit` vẽ ô lớp học trên vật liệu mặt tiền. Mẫu bàn đã gây lỗi chỉ được đặt bởi tuyến nội thất THPT. [Đối chứng 15 cửa](/Users/macstudio/hp-world-work/jobs-out/NQDESK1/E/services-before.json) · [Kết quả 15 cửa](/Users/macstudio/hp-world-work/jobs-out/NQDESK1/E/services-after.json) · [Khối lớp THCS](../js/lm/thcsnq_facade.js) · [Vật liệu mặt tiền](../js/lm/school_kit.js)

## Kiểm thử

Chạy từng tệp độc lập trên commit mã `46183ab5a` bằng Node v24.22.2. Lượt `node --test <tệp>` đạt 210/210 ca trên 25 tệp. Năm tệp đã sửa chạy thêm với `--import ./tests/net/register.mjs`, đạt 48/48 ca. Các lượt cuối có 0 lỗi và 0 ca bỏ qua. [Kết quả từng lượt](/Users/macstudio/hp-world-work/jobs-out/NQDESK1/E/tests/results.json)

| Tệp | Chạy trực tiếp | Nạp register trước |
| --- | ---: | ---: |
| `tests/nq/nqclass1.test.mjs` | 11/11 | 11/11 |
| `tests/nq/nqclass1f.test.mjs` | 7/7 | 7/7 |
| `tests/nq/nq02_readability.test.mjs` | 8/8 | 8/8 |
| `tests/nq/nqclass2.test.mjs` | 7/7 | 7/7 |
| `tests/nq/nqdanhnhan1.test.mjs` | 15/15 | 15/15 |
| `tests/nq/nq00_contract.test.mjs` | 18/18 | — |
| `tests/nq/nq01_layout.test.mjs` | 8/8 | — |
| `tests/nq/nq01_controller.test.mjs` | 22/22 | — |
| `tests/nq/nq02_rooms.test.mjs` | 9/9 | — |
| `tests/nq/nq02_blackboard.test.mjs` | 5/5 | — |
| `tests/nq/nqenter1_rooms.test.mjs` | 7/7 | — |
| `tests/nq/nqenter1_lazy.test.mjs` | 2/2 | — |
| `tests/nq/nqod3_actor.test.mjs` | 35/35 | — |
| `tests/nq/nqfix3_layout.test.mjs` | 2/2 | — |
| `tests/nq/nqfix3_escape.test.mjs` | 8/8 | — |
| `tests/nq/nqpolish2_rooms.test.mjs` | 8/8 | — |
| `tests/nq/nqqa1_solo.test.mjs` | 16/16 | — |
| `tests/nqrooms2_interiors.test.mjs` | 4/4 | — |
| `tests/nqrooms2_narrow.test.mjs` | 2/2 | — |
| `tests/nqrooms2_night.test.mjs` | 2/2 | — |
| `tests/nqrooms2_paint.test.mjs` | 2/2 | — |
| `tests/nqrooms2_provenance.test.mjs` | 4/4 | — |
| `tests/nqrooms2_stair_shell.test.mjs` | 1/1 | — |
| `tests/nqrooms3_rooms.test.mjs` | 5/5 | — |
| `tests/nqrooms3_provenance.test.mjs` | 2/2 | — |

Lần gọi đầu của `nqfix3_layout` dừng ở bước khởi tạo vì Playwright thiếu Chromium trong cache. Lượt chạy lại dùng Chrome đã cài trên Mac, headless Metal dưới `gpulock`, đạt 2/2. [Nhật ký chạy lại](/Users/macstudio/hp-world-work/jobs-out/NQDESK1/E/tests/nqfix3_layout.test.mjs-plain.tap)

Đã đối chiếu `js/main.js` từng byte với bản gốc, đủ 1.798 dòng. Phần bổ sung trong `KNOWLEDGE.md` nằm ở cuối tệp dưới mục §8e. Các ảnh và nhật ký nằm trong thư mục bằng chứng của job. [Bài học §8e](../KNOWLEDGE.md)

## Test oracles updated

Quyết định của chủ dự án ngày 21/11, 22:20 (NQDESK1, mục 2–4) yêu cầu bỏ hình ghế úp và thanh nối, giữ chỗ ngồi và giới hạn draw calls. Các kỳ vọng cũ dưới đây đã ghim trực tiếp mẫu bàn cánh bướm hoặc số đo của mẫu đó.

| Tệp và dòng | Kỳ vọng gốc → kỳ vọng theo NQDESK1 |
| --- | --- |
| `tests/nq/nqclass1.test.mjs:18` | Trong 12 vùng bàn, sáu vùng phải mang mẫu `desk_bow` → cả 12 vùng dùng `desk`, vẫn có sáu vùng phía cửa sổ. |
| `tests/nq/nqclass1f.test.mjs:117` (gốc 121–126) | Ghim sáu trụ bo tròn, ván đầu dày tối đa 26 mm, sáu instance và hai tia vào khe/thùy → kiểm mặt bàn 0,80 m, khoảng trống giữa cặp bàn, trần đồ vật 0,88 m, chân chạm sàn, số instance và mặt băng dưới từng chỗ. Chạy cả P-11 và P-13 ở bốn tier. |
| `tests/nq/nq02_readability.test.mjs:156` | Pin lớp theo T0/T1/T2/T3, từ `23/8936, 23/10600, 24/13128, 24/13928` thành `22/8792, 22/10168, 22/12024, 22/12488` (calls/tam giác). Bốn giá trị hành lang vẫn đối chiếu với mốc cũ. |
| `tests/nq/nqclass2.test.mjs:178` và `:179` | 23 hoặc 24 calls → 22 calls. Tam giác `[8936,10600,13128,13928]` → `[8792,10168,12024,12488]`. Vẫn kiểm giới hạn ngân sách, số atlas, kích thước texture và giải phóng tài nguyên. |
| `tests/nq/nqdanhnhan1.test.mjs:155`, `:157` và `:160` | Hash dữ liệu P-11 đã bỏ khung danh nhân từ `5726ee0d47f92ca179d8ab5b453c5f0c594cbd72f92997fb0edf3d23812b0bc0` thành `6eb45c597f94d20a7deb69d7809f364bb14afb77eb759a98efcb188914db064f`. Mốc trước khi cộng panel đổi từ `22/8886, 22/10550, 23/13078, 23/13878` thành `21/8742, 21/10118, 21/11974, 21/12438`. Vẫn kiểm đúng phần cộng một call, 50 tam giác, hash hành lang và các lệnh vẽ atlas. |
