# XD7 — Đề xuất phân khu và bố trí vành 10 km

Ngày chạy: 2026-11-06. Dữ liệu đã được chủ dự án duyệt ngày 13/11/2026 (approved:true; bản đồ docs/XD7_MAP.png giữ nguyên bản đã duyệt).
Nền dữ liệu: `4f8ffe4eea8533966641b8f841403ac0acc25233`. Hộp không có ref noibo; đối chiếu SHA nền này.

## Cơ sở tính mật độ

Dùng km đường phục vụ cho mặt tiền và điểm dừng; dùng ha footprint nhà ở cho sạp. Không dùng diện tích đất để đặt: đồng ruộng, nước và đất công nghiệp làm sai mật độ đường đô thị. Vành A ×1, vành B ×0,5; phần 1.600–1.750 m không thuộc phép tính. Nhãn A/B lấy theo sector R0 (có mép ô vượt các vòng tròn).

| Hạng mục | Trung tâm đang có | Cơ sở trung tâm | Mật độ | Cơ sở A | Cơ sở B | Mục tiêu A | Mục tiêu B | Theo đất A / B |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Mặt tiền | 120 | 65,005814 km | 1,845989/km | 432,176671 | 374,217085 | 798 | 345 | 1.479 / 1.688 |
| Sạp chợ | 150 | 293,992074 ha | 0,510218/ha | 1.256,896964 | 1.495,141821 | 641 | 381 | 1.848 / 2.110 |
| Điểm dừng xe buýt | 23 | 51,902575 km | 0,443138/km | 363,779762 | 321,567913 | 161 | 71 | 283 / 323 |

Đất khô (lưới 15 m): trung tâm 7,216425 km²; A 88,92585 km²; B 202,9869 km². Nước: h < 0,25 m; vành còn loại polygon nước OSM, có lỗ, bỏ wetland. Diện tích nước không nhập mẫu số đất.

## Phân lớp sector

c50 = 0,493452638 từ 24 ô 450 m nằm trọn trong bán kính 1.600 m. Ngưỡng phố dày = 0,246726319; phố thưa = 0,098690528. Thứ tự: nước (landShare < 0,2) → công nghiệp/cảng (landuse ≥ 0,5 hoặc footprint cảng+civic ≥ 0,6) → phố dày → phố thưa → làng/ruộng.

| Lớp | Ô A | Đất A km² | Tỷ lệ đất A | Ô B | Đất B km² | Tỷ lệ đất B |
|---|---:|---:|---:|---:|---:|---:|
| Phố dày | 148 | 24,8126 | 27,9% | 55 | 10,3399 | 5,09% |
| Phố thưa | 151 | 27,5171 | 30,94% | 276 | 54,0871 | 26,65% |
| Làng và ruộng | 194 | 33,3128 | 37,46% | 656 | 123,7172 | 60,95% |
| Khu công nghiệp / cảng | 20 | 3,1455 | 3,54% | 78 | 14,5836 | 7,18% |
| Sông, hồ, biển | 19 | 0,1379 | 0,16% | 35 | 0,2592 | 0,13% |

Ô mẫu A: -7,-3; ô mẫu B: -3,-17.

Loại đồng ruộng thực có: farmland, greenfield, orchard, paddy. Open land chỉ là lớp bề mặt trong lang_ruong, cách footprint ≥ 25 m và mọi tim đường/ngõ ≥ 12 m. Ao chỉ lấy polygon gốc; pondShare tính trên đất như đề (nước bị loại nên phần lớn bằng 0).

## Chỉ tiêu, nguồn cung và bố trí

| Vành | Hạng mục | Mục tiêu | Cung hợp lệ | Đặt được | Thiếu |
|---|---|---:|---:|---:|---:|
| A | Mặt tiền | 798 | 9.012 | 798 | 0 |
| A | Sạp chợ | 641 | 1.963 | 641 | 0 |
| A | Điểm dừng xe buýt | 161 | 400 | 156 | 5 |
| B | Mặt tiền | 345 | 9.152 | 345 | 0 |
| B | Sạp chợ | 381 | 354 | 354 | 27 |
| B | Điểm dừng xe buýt | 71 | 182 | 71 | 0 |

Cung mặt tiền đã qua điều kiện tĩnh, trước giãn cách giữa các mặt tiền; cung điểm dừng đã snap, đi/về hữu hạn và đúng lớp; cung sạp là số slot thực có ở chợ thật cộng capacity hàng chợ làng đã đặt. Chỉ tiêu vành không đồng nghĩa sức chứa.

| Vành / góc | Hạng mục | Quota | Cung | Đặt | Thiếu quota |
|---|---|---:|---:|---:|---:|
| A-NW | Mặt tiền | 170 | 1.783 | 179 | 0 |
| A-NW | Sạp chợ | chưa quy định | 437 | 138 | chưa quy định |
| A-NW | Điểm dừng xe buýt | 36 | 91 | 39 | 0 |
| A-NE | Mặt tiền | 126 | 260 | 67 | 59 |
| A-NE | Sạp chợ | chưa quy định | 300 | 92 | chưa quy định |
| A-NE | Điểm dừng xe buýt | 31 | 79 | 29 | 2 |
| A-SW | Mặt tiền | 187 | 3.140 | 209 | 0 |
| A-SW | Sạp chợ | chưa quy định | 312 | 100 | chưa quy định |
| A-SW | Điểm dừng xe buýt | 29 | 96 | 37 | 0 |
| A-SE | Mặt tiền | 315 | 3.829 | 343 | 0 |
| A-SE | Sạp chợ | chưa quy định | 914 | 311 | chưa quy định |
| A-SE | Điểm dừng xe buýt | 65 | 134 | 51 | 14 |
| B-NW | Mặt tiền | 74 | 2.191 | 100 | 0 |
| B-NW | Sạp chợ | chưa quy định | 88 | 88 | chưa quy định |
| B-NW | Điểm dừng xe buýt | 18 | 33 | 16 | 2 |
| B-NE | Mặt tiền | 24 | 527 | 14 | 10 |
| B-NE | Sạp chợ | chưa quy định | 64 | 64 | chưa quy định |
| B-NE | Điểm dừng xe buýt | 6 | 14 | 6 | 0 |
| B-SW | Mặt tiền | 112 | 4.595 | 130 | 0 |
| B-SW | Sạp chợ | chưa quy định | 28 | 28 | chưa quy định |
| B-SW | Điểm dừng xe buýt | 13 | 78 | 28 | 0 |
| B-SE | Mặt tiền | 135 | 1.839 | 101 | 34 |
| B-SE | Sạp chợ | chưa quy định | 174 | 174 | chưa quy định |
| B-SE | Điểm dừng xe buýt | 34 | 57 | 21 | 13 |

Quota mặt tiền/điểm dừng dùng phần dư lớn nhất theo km đường, rồi tràn 8 ô kề cùng vành, sau đó toàn vành theo điểm. Thiếu ở góc có thể được bù ở góc khác. Đề chưa chỉ rõ phép chia quota sạp theo sector/quadrant, nên ghi null (chưa quy định), không đặt trọng số mới. Sạp thực đặt vẫn đếm chính xác theo từng ô và chợ.

## Kiểm dữ liệu và các trường hợp dừng tại chỗ

Bundle có 351.251 công trình; SHA nội dung A `7eff4c49fc28bbd166d88008764d442d8eee4c1e9025f8ca96925169bc0617b8`, B `3f23e825cbbf0bdcc07d802d31291075f965d1498932263c96851744f67f22ac`. Dựng lại bằng lệnh dưới; không sửa dữ liệu R0 đã commit.
Ứng viên mặt tiền R0b: 1.955/1.955 khớp buildingId và trung điểm trong 0,05 m; loại 0.
Histogram family khác ở 0 sector; tối thiểu 0 nhà đổi (0%). Danh sách: không có. XB1R chưa gộp.
Mặt tiền bị loại theo điều kiện: lớp bị loại: 213; gần nút giao: 2.192; trong polygon chợ: 24; pháp tuyến ngoài hướng khỏi đường nguồn: 20; đoạn mở dưới mức tối thiểu: 725; gần slot sạp: 25; gần điểm dừng: 95.
Tập P có 2 streetKey đồng thời mang tên một đường r không mở đầu bằng “Phố”; vẫn giữ các key đó: thanh niên; vạn mỹ.

```sh
node tools/data/ring_build_final.mjs --attach /work/attach/R0-ov --j9f /work/attach/J9F-in --ring tools/data/ring --out /work/tmp/r0b/ring --bundle /work/tmp/r0b/bundle
```

Chợ thật đặt: 20; hàng chợ làng ước tính: 24. Không ghi tên chợ/cửa hàng. Trường hợp bỏ hàng hoặc cần quyết định: 20 (liệt kê dưới).
- market:0c22795e02c6: dưới 8 slot hợp lệ, bỏ hàng; slot hợp lệ 3; capacity 8.
- market:0f6c7c5141de: dưới 8 slot hợp lệ, bỏ hàng; slot hợp lệ 0; capacity 12.
- market:1b255f7c0f49: không có đường motor trong bán kính 150 m.
- market:8bce1881531a: dưới 8 slot hợp lệ, bỏ hàng; slot hợp lệ 6; capacity 16.
- market:e98f117a1550: thuộc lớp bị loại hoặc vùng đệm trung tâm.
- n12330704031: không có đường motor trong bán kính 150 m.
- n12330704029: không có đường motor trong bán kính 150 m.
- n12330714893: không có đường motor trong bán kính 150 m.
- n12318872986: không có đường motor trong bán kính 150 m.
- n12330704028: không có đường motor trong bán kính 150 m.
- n12330704022: không có đường motor trong bán kính 150 m.
- n12330704030: không có đường motor trong bán kính 150 m.
- n12330704052: không có đường motor trong bán kính 150 m.
- n12330704050: không có đường motor trong bán kính 150 m.
- n12330704057: không có đường motor trong bán kính 150 m.
- n12330704046: không có đường motor trong bán kính 150 m.
- n12330714726: không có đường motor trong bán kính 150 m.
- n12330704043: không có đường motor trong bán kính 150 m.
- n12330704047: không có đường motor trong bán kính 150 m.
- n12330704045: không có đường motor trong bán kính 150 m.

Snap điểm dừng là nút ảo chèn đúng điểm chiếu trên cạnh graph cùng wayId; đi/về tính cả đoạn cạnh theo chiều hợp lệ, không cộng đường nối từ OSM. Hướng kerb theo làn phải hợp chiều; đường hai chiều lấy phía điểm OSM, điểm gap lấy bên phải chiều polyline. Vị trí đề xuất không phải chứng nhận tuyến xe chạy ngoài thực địa.

Điểm dừng bị loại theo lý do: không có đường đi và về hữu hạn: 39; ngoài phần sở hữu hoặc thuộc lớp cấm: 53; không snap được: 102. Hub được giữ: 0. Đã lược 30 tên nguồn có tham chiếu cơ sở kinh doanh (danh sách candidateId trong params; tên:null, không bịa tên thay).

## Hệ quả xe buýt và bàn giao

A: 156 ÷ 8 ≈ 19,5 vòng; B: 71 ÷ 8 ≈ 8,88 vòng (chỉ công thức tham khảo). Trung tâm 17 xe / 3 vòng; cần chủ dự án/G0 quyết số xe; ràng buộc hiện tại 17 xe, tuyến 03 dừng ở Sân Lạch Tray. Không đề xuất tuyến, số xe hoặc schema queue zone mới.

R1e/R2 nhận geometry + row nhưng chỉ thêm v2 sau quy trình của họ. XB8c2 đọc class/dressing, giữ nguyên family XB1, không dựng lại cap 85%. queueZoneProposal chỉ là đề xuất cho G0/G8. Mỗi mặt tiền một chủ. Bản đồ duy nhất: docs/XD7_MAP.png.

## Xác minh, bằng chứng và giấy phép

Các tệp JSON sinh từ cùng params; tool kiểm hình học/spacing/id/zone/route và arithmetic trước khi ghi. Bằng chứng lệnh, exit code, so byte hai lượt, test nền/cuối, bản đồ và tự rà: /work/evidence/xd7/self_review.md; /work/evidence/xd7/gates.json; /work/evidence/xd7/bundle.json; /work/evidence/xd7/determinism.json; /work/evidence/xd7/map_render.json; /work/evidence/xd7/map_text_check.png. Không có game assets và không chạy game/GPU; bản đồ canvas 2D chỉ kiểm render tài liệu.

Copyright OpenStreetMap contributors.
This derived geographic database is made available under ODbL 1.0.
https://www.openstreetmap.org/copyright
https://opendatacommons.org/licenses/odbl/1-0/
Overture Maps Foundation; OpenStreetMap contributors; Microsoft; Google Open Buildings. Release 2026-09-23.0. ODbL 1.0 (OpenStreetMap); CDLA-Permissive-2.0 (Microsoft); CC-BY-4.0 / ODbL (Google Open Buildings). https://docs.overturemaps.org/attribution/

Brand scan toàn repo giữ nguyên lỗi nền ở js/gfx/profile.js; quét riêng các tệp XD7, mọi name string và HTML bản đồ không có hit mới. Test nền và cuối cùng khớp theo tên; số đạt/bỏ qua và exit code được lưu trong base-final-comparison.json và self_review.md.

Node 24 trả exit0 và 0 test khi glob test chưa có tệp ở base; cổng đỏ vì vậy dùng tên tệp cụ thể (exit1) và kiểm git cat-file (tệp không có trong SHA nền), không tính lượt glob rỗng là test đạt. Bộ test cuối chạy glob thực và có số test dương.

Không dùng ảnh bản đồ thương mại hay hình Street View. Tên doanh nghiệp không đưa lên bản đồ; attribution nguồn được giữ nguyên theo giấy phép.

## Phần chưa đủ quy tắc / thiếu cung

- Quy tắc chưa định nghĩa phân bổ quota sạp theo sector/quadrant; ghi null.
- vành A thiếu 5 điểm dừng.
- vành B thiếu 27 sạp.

Các điểm cần chủ dự án/Claude Design/G0 chốt từ dữ liệu:
- Vành B còn thiếu 27 sạp sau khi xét hết ứng viên chợ làng: chấp nhận phần thiếu trong bản đồ này hay yêu cầu Claude Design chỉnh params?
- Vành A còn thiếu 5 điểm dừng sau giãn cách và kiểm đường đi/về: chấp nhận phần thiếu hay để Claude Design xử lý tiếp?
- Claude Design/G0 cần bổ sung quy tắc chia quota sạp theo sector/quadrant trước khi receiving consumer cần trường này.

STATUS: PARTIAL: Quy tắc chưa định nghĩa phân bổ quota sạp theo sector/quadrant; ghi null; vành A thiếu 5 điểm dừng; vành B thiếu 27 sạp
