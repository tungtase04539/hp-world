# So sánh game với ảnh Street View thật: 551 điểm × 8 hướng (19/10/2026)

Báo cáo cho chủ dự án. Bản game được chụp là nhánh `dot3` (gộp vào nhánh chụp ở commit `e9d6b6e`). Giám khảo là
DeepSeek-V4.1-Flash, đề `tools/ai/pano_compare_prompt.md` v3, bật suy luận. Opus điều phối và kiểm lại.
Mọi số liệu máy đọc được nằm ở `C:/Users/Admin/hp-world-work/pano_full/report/` (danh sách tệp ở §8).

## 1. Kết luận ngắn

- **Đã phủ đủ 100 %:** 4.408/4.408 ảnh thật đều có ảnh game cùng vị trí, cùng hướng và cùng góc nhìn, và đều đã được chấm.
- **Mức khớp trung bình là 54,4 %.** Tính trên 4.385 view có ảnh thật dùng được, trung vị 56 %. Tính theo điểm (trung bình
  8 hướng), trung bình cũng là 54,4 %. Quy sang thang Opus 0–10 theo ánh xạ hiệu chuẩn thì vào khoảng **5,3**. Nhưng ở dải
  45–65 % (khoảng 80 % số view), Opus chấm thấp hơn ánh xạ đó **0,8–0,9 điểm** (25 view ngẫu nhiên/rải giữa dải, §4), nên ước
  lượng cho cả tổng thể là **Opus ≈ 4,4–4,5**.
- **Số view hoặc điểm đạt ≥ 80 %: không có (0/4.385 view, 0/549 điểm).** View cao nhất được 73 %, điểm cao nhất được 64 %.
  Chỉ 8 view đạt ≥ 70 %. Có 1.179 view (27 %) đạt ≥ 60 %, nhưng chỉ 25 điểm (4,6 %) có trung bình ≥ 60 %.
- **Nguyên nhân lớn nhất không phải "thiếu đồ trang trí".** Đứng đầu là các lỗi ở cấp cả cảnh: dữ liệu nhà sai hoặc thiếu,
  khối nhà dí sát camera, hoặc ảnh thật chụp ở chỗ game không dựng (ngõ, lối đi có mái, lô đất trống, trong cổng trường).
  Sau đó đến chiều cao nhà, cây đường phố và chương trình mặt tiền. Xem §5.
- **Về khả thi:** dùng mã và dữ liệu (không dùng ảnh Google làm texture) thì mục tiêu thực tế là **TB khoảng 60–64 %** sau 3
  đợt sửa. **Đạt ≥ 80 % trên diện rộng là KHÔNG khả thi** với phong cách low-poly sinh thủ tục cộng luật cấm tên thương hiệu
  thật. Chỉ có thể nhắm ≥ 80 % cho một bộ vài chục góc "điểm nhấn", và cần ảnh tự chụp, mô hình Meshy, dữ liệu từng nhà. Xem §7.

## 2. Bằng chứng phủ 100 %

| Bước | Số lượng | Kiểm tra |
|---|---|---|
| Ảnh thật `audit/550_pano_dai_trung_tam_hai_phong/<pano>_hHHH_p0.jpg` | 551 điểm × 8 hướng = **4.408** | `views_all.json` sinh từ danh sách tệp |
| Ảnh game `pano_full/game/*.png` (1280×634) | **4.408**, không thiếu ảnh nào | Có ảnh cho mọi tên ảnh thật; không ảnh đen, trống hay trùng; nhật ký lỗi JS `game/_chunks.jsonl` (22 lô) phủ **4.320/4.408** view, 0 lỗi; 88 view còn lại (xem dưới) không có trạng thái lỗi được ghi |
| Ảnh ghép REAL\|GAME cùng FOV `pano_full/pairs/*.jpg` | **4.408** (+ `_manifest.json`) | `tools/qa/pano_pair.py` (FOV ảnh thật đo f = 478 px, KNOWLEDGE §8b) |
| Phán quyết DeepSeek `pano_full/ds/*.json` | **4.408**, `_summary.csv` 4.408 dòng, cùng đề v3 | 30.814 lỗi được liệt kê; $11,34 |

Chụp bằng **cả hai GPU cùng lúc**: RTX 4060 ≈ 2.288 view, Radeon 890M ≈ 2.120 view (1.320 view lô riêng + 800 view phần
đuôi). Danh sách giao cho dGPU (`views_dgpu.json`) có 3.088 view, nhưng `logs/cap_dgpu.err` dừng ở phiên 11/16 (2.200/3.088);
thêm 88 view (`views_dgpu` chỉ số 2200–2287, từ pano_394…, mtime 05:44:42–05:46:18) là phần lô 12 chụp dở, không ghi nhật ký.
Lượt đuôi của 890M (`views_igpu2.json`, tập con của danh sách dGPU) dừng ở 4/9 (800/1.603). Cả hai tiến trình chụp được dừng
khi mọi tệp đã có. Mỗi GPU có khoá riêng và chỉ chạy 1 Chrome, nên tổng cộng không quá 2 Chrome. Mất 0,85 giờ, máy không lỗi
driver và không màn hình xanh.

Có 23 view bị loại khỏi số "sạch" vì ảnh thật hỏng: trang YouTube (pano_001_h000), ảnh tối hoặc trong nhà
(pano_263 và pano_264 hỏng cả 8 hướng), sai cảnh. Danh sách ở `stats.json → excluded`. Có 1 view game bị cờ hỏng là
pano_095_h270; view này **vẫn được tính** trong 4.385 view sạch vì ảnh thật dùng được (ảnh hưởng tới TB < 0,01 %). Số điểm
tính trung bình là 549 (cần ít nhất 4 hướng dùng được).

## 3. Kết quả tổng

### 3.1 Phân bố % khớp

| Khoảng % | 10–19 | 20–29 | 30–39 | 40–49 | 50–59 | 60–69 | 70–79 | ≥ 80 |
|---|---|---|---|---|---|---|---|---|
| Số view (4.385) | 10 | 37 | 127 | 673 | **2.359** | 1.171 | 8 | **0** |
| Số điểm (549, TB 8 hướng) | 0 | 1 | 7 | 56 | **460** | 25 | 0 | **0** |

| Ngưỡng | ≥ 50 % | ≥ 60 % | ≥ 65 % | ≥ 70 % | ≥ 75 % | ≥ 80 % |
|---|---|---|---|---|---|---|
| View | 3.538 (80,7 %) | 1.179 (26,9 %) | 90 (2,1 %) | 8 (0,2 %) | 0 | **0** |
| Điểm | 485 (88,3 %) | 25 (4,6 %) | 0 | 0 | 0 | **0** |

Không hướng nhìn nào lệch hẳn so với các hướng khác: trung bình theo 8 hướng nằm trong khoảng 53,7–55,0 %.

### 3.2 Theo thành phần (thang 0–100 của giám khảo)

| Thành phần | TB | r với % khớp | Ghi chú |
|---|---|---|---|
| Ánh sáng/bầu trời | 65,2 | 0,61 | tốt nhất |
| Bố cục đường | 64,0 | **0,89** | quyết định điểm: bố cục sai thì cả view sai |
| Vạch kẻ/mặt đường | 56,3 | 0,62 | |
| Khối nhà | 50,4 | **0,88** | |
| Mặt tiền | 46,3 | 0,85 | |
| Cây xanh | 46,0 | 0,50 | dao động lớn (SD 13,8) |
| Đời sống phố | 45,7 | 0,53 | thấp nhất |

### 3.3 Theo khu vực

![Bản đồ % khớp theo điểm](SO_SANH_PANO_2026-10_map.png)

Bản gốc: `C:/Users/Admin/hp-world-work/pano_full/report/map.png`. Màu càng đậm thì khớp càng tốt; nhãn là 12 điểm kém nhất.

- **Kém nhất** là dải phía bắc ven sông Cấm và sông Tam Bạc, khoảng Z −1000…−750. Ô 250 m quanh pano_305 có TB 44,9 %, ô quanh
  pano_334 có TB 45,2 %. Ở đây có xóm ven sông, thuyền, ngõ nhỏ, lô đất trống, và game dựng thành "phố chuẩn" (xem G09/G15/G25).
  Các điểm kém khác: 546 (27,6 %), 502, 187, 125/126 (lô đất trống quây tôn bị dựng thành chợ).
- **Tốt nhất** là các phố rộng có cây và dải ven sông Tam Bạc đã chỉnh kỹ (pano_007, 202, 209: 62–64 %). Cầu Hoàng Văn Thụ đạt
  70 %. Ô 250 m tốt nhất được TB 59,4 %.
- Bảng đủ 68 ô ở `stats.json → areas_worst10 / areas_best10`; số liệu từng điểm có toạ độ ở `per_pano.csv`.

## 4. Con số DeepSeek tin được đến đâu (Opus kiểm 40 view)

Opus tự xem 40 ảnh ghép, xáo thứ tự: 15 view DeepSeek chấm tệ nhất, 15 view ngẫu nhiên, 10 view chấm tốt nhất. Lượt phản
biện chấm thêm 10 view ngẫu nhiên ở dải 38–64 % (seed 20261019, ngoài mẫu 40, nhóm `spot`). Opus chấm
thang 0–10 giống lượt hiệu chuẩn, rồi so với % của DeepSeek đã quy đổi (`opus10 ≈ 0,093·% + 0,23`).
Chi tiết ở `report/opus_check.json`; ảnh ở `report/opus_sheets/`.

| Nhóm | n | DS TB | DS quy đổi | Opus TB | Lệch (DS − Opus) | MAE | Pearson | Spearman |
|---|---|---|---|---|---|---|---|---|
| Cả mẫu | 40 | 44,3 % | 4,35 | 3,83 | **+0,53** | 0,57 | **0,96** | **0,95** |
| 15 tệ nhất | 15 | 18,5 % | 1,95 | 1,70 | +0,25 | 0,34 | 0,44 | 0,46 |
| 15 ngẫu nhiên | 15 | 53,1 % | 5,17 | 4,40 | **+0,77** | 0,79 | 0,69 | 0,60 |
| 10 tốt nhất | 10 | 70,0 % | 6,74 | 6,15 | +0,59 | 0,59 | 0,66 | 0,67 |
| 10 rải dải giữa (phản biện) | 10 | 52,8 % | 5,14 | 3,95 | **+1,19** | 1,19 | 0,90 | 0,89 |
| **Ngẫu nhiên + rải (đại diện tổng thể)** | 25 | 53,0 % | 5,16 | 4,22 | **+0,94** | 0,95 | **0,77** | 0,76 |

Mẫu 40 được dựng quanh hai đầu (15 tệ + 10 tốt). Vì thế r 0,96 và lệch +0,53 của "cả mẫu" bị hai đầu kéo: r cao vì dải điểm
rộng, lệch nhỏ vì ở đầu tệ DS gần đúng. Khoảng 80 % view nằm ở 45–65 %, nên con số đại diện là của nhóm ngẫu nhiên: **r 0,69
(15 view), lệch +0,77**. Gộp với 10 view rải thì r 0,77, lệch +0,94.

Kết luận về độ tin:
1. **Thứ hạng: tin được.** 15/15 view DeepSeek chấm tệ nhất đúng là tệ thật (Opus ≤ 3). 9/10 view chấm tốt nhất được Opus ≥ 6.
   Trong dải giữa thì xếp hạng chỉ ở mức vừa: r 0,69 (ngẫu nhiên); trên 10 view rải, Spearman 0,89. Con số 0,96 là trên toàn
   dải và bị phóng đại bởi cách chọn mẫu hai đầu.
2. **Mức tuyệt đối: DeepSeek chấm cao hơn.** Ở dải 45–65 %, nơi có phần lớn view, DeepSeek (sau quy đổi) cao hơn Opus khoảng
   **0,8–0,9 điểm**; chỉ ở đầu tệ mới gần đúng (+0,25). Vì vậy TB 54,4 % ứng với **Opus ≈ 4,4–4,5**, không phải 4,8. DS 80 %
   chỉ tương đương Opus khoảng 6,8–6,9 chứ không phải 7,7.
   **Lệch có hệ thống:** DeepSeek vẫn cho 52–58 % khi bố cục đường đúng nhưng mặt nhà gần camera sai hẳn. Ví dụ pano_094_h315
   được 57 % (Opus 3,0), pano_097_h135 được 52 % (Opus 3,0), pano_369_h180 được 57 % (Opus 4,0).
3. **Một view lẻ trong dải 45–65 %:** sai số khoảng ±0,8 điểm Opus, tương quan chỉ 0,6–0,7. Không dùng để so một view trước và
   sau khi sửa. So sánh trước/sau phải dùng nhiều điểm (≥ 20 điểm × 4–8 hướng) và cùng đề (KNOWLEDGE §8b). Độ lặp của một view là
   SD 3,5 %.
4. **Danh sách lỗi** (đo ở lượt hiệu chuẩn): khoảng 95 % chi tiết là đúng. Nhưng phần **nguyên nhân gốc** DeepSeek tự đoán khi gom
   cụm thì sai ở khoảng 1/3 nhóm lớn (xem §5, cột "Opus kiểm"). Phải grep mã trước khi sửa.
5. **Trần thang chấm:** đề v3 bắt liệt kê ít nhất 3 lỗi mỗi view. Hồi quy (§5) cho hệ số chặn 80, tức là kể cả khi sửa hết mọi lỗi
   đã liệt kê, giám khảo này cũng khó cho trên khoảng 80 %. Muốn đo "≥ 80 %" thật thì cần đề khác: không bắt tối thiểu 3 lỗi, và
   có mốc ≥ 80 kèm ảnh mẫu. Kết quả đề mới đó phải được Opus kiểm.

## 5. Vấn đề hàng đầu: nhóm nguyên nhân gốc

Cách làm:
- DeepSeek gom **toàn bộ 30.703 lỗi** của các view sạch qua 3 bước (`tools/ai/ds_pano_cluster.mjs`, ~$1,2):
  - lập taxonomy theo 6 mảng hệ, mỗi mảng gửi toàn bộ câu mô tả lỗi kèm DS_HIEU_APP §1–7 (1M ngữ cảnh, suy luận bật);
  - phân loại từng lỗi vào cụm, nên số đếm là chính xác;
  - hợp nhất 101 cụm thành 28 nhóm.
- Opus kiểm từng nhóm lớn bằng mã và dữ liệu, gán tay 7 cụm bị bỏ sót, và **sửa nguyên nhân** ở những chỗ DeepSeek sai.
- **"Điểm mất"** lấy từ hồi quy `% ≈ 80,2 + Σ β_g·(tổng mức lỗi nhóm g)` trên 4.385 view (R² 0,49, `tools/qa/pano_groups.py`).
  Đây là số % trung bình **tối đa** có thể lấy lại nếu sửa HẾT nhóm đó, theo thang của giám khảo. Đây là ước lượng tương quan,
  sai số khoảng ±50 %.
- Dữ liệu đầy đủ: `report/groups_final.json`. Ví dụ từng nhóm là ảnh ghép `C:/Users/Admin/hp-world-work/pano_full/pairs/<view>.jpg`.

| # | Nhóm | Số lỗi / view có lỗi | Điểm mất (trần) | Opus kiểm nguyên nhân | Cần |
|---|---|---|---|---|---|
| G09 | Dữ liệu nhà: thiếu nhà thật, nhà SINH lấp lên đất trống, gộp/tách lô sai | 1.830 / 1.612 (37 %) | **2,4** | Đúng một phần: 11.905/43.372 nhà là SINH (`COV_TARGET` 0,77) | dữ liệu |
| G05 | Cây đường phố: vị trí, mật độ, cỡ, loài | 2.402 / 2.286 (52 %) | **1,9** | Sai một phần: loài ĐÃ theo chữ mô tả pano (treemap); thiếu là cây theo TỪNG cây | dữ liệu |
| G01 | "Camera lệch": thực chất là cả cảnh sai (khối dí camera, chỗ game không dựng) | 1.454 / 1.434 (33 %) | **1,8** | **DS sai** (xem dưới) | dữ liệu + mã |
| G06 | Chiều cao, số tầng, đường chân trời | 1.839 / 1.614 (37 %) | **1,8** | Hợp lý một phần: vân tay (có `floors`) đã phủ 92 % nhà mặt phố ≤ 20 m quanh pano, 70 % ở ≤ 40 m; chỗ hở chính là cách DỰNG thuộc tính và dải 20–40 m | mã + dữ liệu |
| G02 | Chương trình mặt tiền: ít mô-đun, chọn theo hash | 2.113 / 1.870 (43 %) | **1,7** | Đúng: `groundModule()`/bộ `SETS.G*` chọn theo hash, thư viện mô-đun ít; vân tay gần camera đã phủ 92 % (≤ 20 m) nên thiếu chủ yếu ở mã dựng | mã |
| G15 | Mặt cắt đường quá rộng, nhầm sân/đường | 1.017 / 975 (22 %) | 1,4 | Hợp lý; nhiều ví dụ thật ra là ảnh ở ven sông hoặc trong ngõ | dữ liệu |
| G18 | Công trình điểm nhấn, tượng đài, cẩu cảng | 882 / 824 (19 %) | 1,2 | Hợp lý | mô hình |
| G14 | Đời sống buôn bán: sạp, quán cóc, hàng bày | 1.468 / 1.340 (31 %) | 1,2 | Đúng một phần: đã có `PROPS_MARKETS`/`marketLevels`, nhưng bằng chứng chỉ 0–3 mỗi điểm | mã |
| G10 | Tầng trệt "phẳng": cửa cuốn, bay mở chỉ là hình vẽ | 1.006 / 913 (21 %) | 1,0 | Sai một phần: W5-B đã giảm cửa đóng; thiếu là CHIỀU SÂU bay mở | mã |
| G03 | Biển hiệu: chữ/màu khác thật | 1.229 / 1.075 (25 %) | 1,0 | Có trần do luật cấm thương hiệu | — |
| G04 | Ô tô đỗ: ít, mẫu xe hộp | 1.394 / 1.362 (31 %) | 1,0 | **DS sai** "không có lớp xe đỗ": đã có `PROPS_EVIDENCE` (xe 0/1/2 = 144/279/128 điểm) | mã + mô hình |
| G21 | Tường rào, cổng, lan can thiếu chi tiết | 792 / 725 | 0,9 | Hợp lý | mô hình |
| G19 | Màu tường/mái sạch, không cũ bẩn | 926 / 868 | 0,9 | Hợp lý | mã (decal tự vẽ) |
| G28 | Nhiễu giám khảo / khó phân loại | 833 / 744 | 0,8 | — | đề chấm |
| G07 | Dây điện, trạm biến áp, cột | 1.217 / 1.198 | 0,8 | Hợp lý | mã |
| G12 | Xe máy đỗ: thưa chỗ này, hàng đều tăm tắp chỗ kia | 1.142 / 1.132 | 0,8 | Hợp lý | mã |
| G08 | Vật liệu vỉa hè | 1.084 / 1.075 | 0,7 | **DS sai** "mặc định gạch đỏ": đã có `ROAD_PAVE_EVIDENCE` 530 điểm × 4 loại; thiếu là ĐỘ GIỐNG của texture | mã |
| G22 | Băng rôn, cờ, chậu cây, ban công | 950 / 858 | 0,7 | Hợp lý | mã |
| G13 | Đồ phố: trụ cứu hoả, thùng rác, ghế, kiểu đèn | 1.304 / 1.108 | 0,7 | Hợp lý | mã |
| G11 | Vạch kẻ đường | 1.804 / 1.776 (41 %) | 0,6 | **Đúng**: `roadnet.js:1173–1174` mặc định đường s rộng ≥ 8 m có tim vàng + mép + rãnh, đường t rộng ≥ 8 m chỉ tim vàng; nhãn ảnh ở 169/551 điểm nhưng lan theo cả way trong 150 m (`:1176–1178`) | dữ liệu |
| G17 | Mô hình cây (tán thưa, cau, đa) | 1.500 / 1.478 | 0,6 | Hợp lý | mô hình |
| G16 | Mái che, bạt | 737 / 684 | 0,6 | Hợp lý | mã |
| G20 | Hình học biển: quá to, lơ lửng, sai bay | 611 / 597 | 0,4 | Hợp lý | mã |
| G25 | Công trường, đổ nát, đất hoang bị "làm sạch" | 233 / 215 | 0,3 | Đúng (ví dụ 125, 126: lô quây tôn thành chợ) | dữ liệu |
| G27 | Nước (màu, độ rộng), kết cấu cầu | 325 / 255 | 0,3 | Hợp lý | mô hình |
| G23 | Mặt tiền lốm đốm, nhiễu hạt | 269 / 260 | 0,2 (nhiều khả năng bị đếm thiếu) | **Chưa rõ**; nghi (1) trần mip `MGP` trong shader, (2) lọc mip trên kênh alpha phân lớp, (3) mô-đun tần số cao. Xem mục F | mã |
| G24 | Nhãn hoặc vật gỡ lỗi sót | 239 / 235 | 0,1 | Hợp lý | mã |
| G26 | Phơi sáng | 103 / 103 | 0,1 | — | mã |

### 5.1 Chi tiết các nhóm lớn (nguyên nhân Opus đã kiểm → cách sửa)

**A. Lỗi "cả cảnh sai" (G01 + một phần G09/G15/G25).** 174 view < 40 % (121 điểm), TB 32 %. Riêng nhóm này làm TB toàn bộ tụt
khoảng 1 điểm %.
- Ví dụ: `pairs/pano_502_h180.jpg`, `pano_499_h270.jpg`, `pano_182_h225.jpg`, `pano_383_h045.jpg`, `pano_546_h045.jpg`,
  `pano_125_h000.jpg`.
- DeepSeek đoán nguyên nhân là "tư thế camera chụp QA đặt tay, sai cao độ hoặc FOV". **Sai.** Opus đã kiểm:
  - `views_all.json` lấy đúng X, Z của `audit/pano_index*.json`;
  - mắt camera ở chân + 2,2 m (`js/main.js` teleport), gần độ cao xe Street View khoảng 2,5 m;
  - hướng nhìn đúng quy ước (h = 0 là bắc, −Z);
  - FOV ảnh thật đã cắt khớp game (f = 478 px).

  Nguyên nhân thật có ba loại:
  1. **Khối nhà dí sát camera.** `tools/qa/pano_geom_check.mjs` bắn tia từ camera:
     - 195 view (4,4 %) có mặt nhà RB cách < 6 m ngay giữa khung, TB 47 %, trong khi view có nhà ở ≥ 20 m đạt TB 56 %;
     - không còn nhà RB nào chứa camera (citygen `panoHit` đã giết);
     - một số view tệ nhất (pano_182 h225, pano_383 h045) bị khối **không thuộc RB** che: khối đặt tay hoặc landmark, đúng lỗi
       "engulf" ghi ở KNOWLEDGE tháng 7/2026, mà lưới an toàn hiện tại không bắt được.
  2. **Ảnh thật chụp ở chỗ game không dựng:** trong ngõ (383), lối đi có mái (546), trong cổng trường mầm non (430), xóm thuyền
     ven sông (333, 334), lô đất trống quây tôn (125, 126). Đây là dữ liệu bản đồ thiếu hoặc sai, không phải lỗi camera.
  3. Toạ độ GPS Street View lệch vài mét so với footprint Overture. Cái này nhẹ hơn hai loại trên.
- **Cách sửa:**
  - (a) Viết công cụ **dò bằng raycast trong game**: 1 Chrome qua `gpulock`, đứng ở 551 điểm × 8 hướng, bắn tia trong ±10° giữa
    khung, liệt kê mesh/đối tượng < 6 m kèm tên nguồn (RB, landmark, cellsink, anchorwalls). So với "đường thông" trong ảnh thật.
    Sửa dữ liệu theo danh sách, không sửa mù.
  - (b) Cho DeepSeek gắn nhãn từng ảnh thật: "ngõ / lối có mái / sân trong cổng / lô trống / ven sông" (cách làm giống
    `mark_labels`, chỉ lấy THUỘC TÍNH, không lấy texture).
  - (c) Dùng nhãn đó để dựng lô trống, rào tôn, xóm ven sông, hoặc đánh dấu "không dựng được" và loại khỏi chỉ tiêu.
- Ước tính được thêm **+1 đến +1,5 % TB**, và rất lớn ở các điểm tệ (+20–30 %/view). Công sức **M**.

**B. G09 dữ liệu nhà + G06 chiều cao + G02/G10/G19 mặt tiền** (chung một đòn bẩy: **vân tay mặt tiền theo ảnh**).
- Ví dụ: `pano_493_h135` (chiều cao), `pano_547_h270` và `pano_020_h000` (mặt tiền), `pano_499_h270` (nhà SINH sai chỗ).
- Đã kiểm:
  - `js/buildings_real.js` có 43.372 nhà, trong đó 11.905 nhà SINH lấp khe hoặc lõi ô tới `COV_TARGET = 0,77`;
  - vân tay mặt tiền (màu, kiểu, ban công, cửa sổ, tầng trệt, mái che, mái, tuổi, **số tầng**) chỉ có ở 4.738 nhà;
  - nhà còn lại chọn mô-đun bằng `ihash`/`pidx` (`js/citygen.js groundModule()`, bộ `SETS.G*`).
  - nhưng mẫu số 43.372 không quyết định chỉ số này: `tools/gen_facade_fp.mjs` ĐÃ đọc 3.306/4.408 ảnh (551 pano × 6 hướng).
    Chạy lại cho thấy độ phủ nhà mặt phố quanh pano là **92,2 % ở ≤ 20 m** (2.328/2.526) và **69,9 % ở ≤ 40 m** (3.320/4.749).
    Thêm 2 hướng còn lại chỉ được thêm ít.
- Vì vậy chỗ hở mặt tiền nay chủ yếu nằm ở **cách dựng thuộc tính fp** (thư viện mô-đun, bộ `groundModule`/`SETS.G*`, độ thật
  của màu và tuổi nhà) và ở **dải 20–40 m** (70 %).
- **Cách sửa:**
  - so lại từng thuộc tính fp với ảnh ở các view mặt tiền kém nhất: nhà ≤ 20 m đã có fp mà vẫn sai là lỗi dựng, không phải thiếu
    dữ liệu; bổ sung fp cho dải 20–40 m;
  - nhà SINH nào nằm ở chỗ ảnh thấy đất trống, công trường hoặc nhà thấp thì phải bị phủ quyết (thêm `gap_veto_*` mới);
  - thêm mô-đun còn thiếu (cửa vòm, cửa chớp gỗ, phào, ban công sâu) và **bay mở có chiều sâu** (lõm vào, có đồ bên trong) thay
    cho hình vẽ phẳng.
- Ước tính **+1,5 đến +2,5 %** (hạ từ +2,5–3,5 vì tiền đề "chỉ 10,9 % nhà có vân tay" không đúng cho nhà nhìn thấy). Con số chắc
  hơn phải lấy từ đo trước/sau trên dữ liệu W4-A. Công sức **L–XL**.

**C. G05 + G17 cây.**
- Ví dụ: `pano_306_h225`, `pano_305_h225`, `pano_310_h225`.
- DeepSeek nói "loài không theo bằng chứng". **Sai một phần:** `js/trees.js` đã chọn 9 loài theo chữ mô tả 551 điểm (xà cừ 194,
  bàng 127, phượng 96…). Cái thiếu là **vị trí, số cây, cỡ cây theo TỪNG ảnh**: hiện cây được trồng thành hàng theo phố. Cau
  vua/dừa bị đặt nhầm ở công viên và vỉa hè (`pano_001_h090`).
- **Cách sửa:** nhãn ảnh "số cây / cỡ / loài / tán phủ đường" cho 4.408 view → `treemap`; giảm cây ở mặt tiền buôn bán; bỏ cau ở
  chỗ ảnh không có cau; thêm cây tán rộng phủ ra lòng đường.
- Ước tính **+1 đến +1,5 %**. Công sức **L**.

**D. G11 vạch kẻ đường (đã xác nhận trong mã).**
- Ví dụ: `pano_464_h270`, `pano_468_h225`.
- `js/roadnet.js:1173–1174`: không có nhãn ảnh thì đường cấp **s** rộng ≥ 8 m được mặc định **tim vàng + mép + rãnh**, đường
  cấp **t** rộng ≥ 8 m được **chỉ tim vàng**. `ROAD_MARK_LABELS` mới có 169/551 điểm, nhưng mỗi nhãn lan theo cả way trong
  150 m (`:1176–1178`), nên phần đường thực sự có nhãn lớn hơn con số 169 điểm gợi ý.
- **Cách sửa:** gắn nhãn vạch cho 382 điểm còn lại (DeepSeek vision, < $1, kiểu `mark_labels.json`). Đổi mặc định của đường t
  thành "không vạch". Thêm vạch mờ, cũ.
- Ước tính **+0,4 %**. Công sức **S**.

**E. G04 + G12 + G14 + G07 + G13 đời sống phố.**
- Ví dụ: `pano_477_h090` (xe đỗ), `pano_541_h180` (xe máy), `pano_187_h000` (sạp), `pano_490_h225` (dây điện).
- Đã có bằng chứng theo điểm (`PROPS_EVIDENCE`: xe máy 0–3, ô tô 0–2, cột, đèn, đồ vụn, chợ), nhưng mỗi điểm chỉ có MỘT mức
  thô lấy từ chữ mô tả.
- **Cách sửa:** nhãn theo từng view và từng bên đường (trái/phải; số ô tô, xe máy, sạp, quán cóc), xếp theo cụm trước cửa
  hàng thay cho lưới đều; thêm mẫu xe và bộ đồ quán cóc; tăng số sợi dây và thêm tủ điện.
- Lưu ý: xe và người trong ảnh thật là **tạm thời**, mỗi lần chụp mỗi khác, nên không bao giờ khớp 100 %.
- Ước tính **+1,5 đến +2 %**. Công sức **L**.

**F. G08 vỉa hè, G23 lốm đốm, G26 ánh sáng, G24 nhãn sót** (rẻ).
- G08: bằng chứng vật liệu đã có, nên chỉ cần làm texture bớt bão hoà, viên gạch nhỏ hơn, thêm mòn và vết bẩn (tự vẽ, không dùng
  ảnh Google).
- G23: kết luận cũ "DS sai, atlas đã `LinearMipmapLinear` + anisotropy 8" KHÔNG đứng được. Mã có hai chỗ đáng nghi:
  - `js/citygen.js:396` `MGP = 2^(log2(CPX)−3,5)` (≈ 22,6 texel/px với CPX 256) và `:460` kẹp vết `textureGrad` ở MGP
    ("trần mip"), nên ở xa lấy mẫu thiếu và răng cưa;
  - `:571–573` tách lớp vật liệu wW/gW/kW/sW bằng `hat()` trên `tx.a` đã lọc mip, nên mã lớp bị trung bình hoá thành lớp sai;
  - nghi thêm mô-đun có họa tiết tần số cao (hoa gió, lưới đục lỗ).
  - Lốm đốm dày phủ cả mặt nhà thấy ở `pairs/pano_030_h135.jpg` và `pano_256_h315.jpg` (2/10 view rải ngẫu nhiên), trong khi DS
    chỉ ghi G23 ở 260 view, nên G23 nhiều khả năng bị **đếm thiếu**.
  - Cách làm: thử A/B bằng 1 Chrome qua `gpulock` ở `pano_030_h135`, `pano_256_h315`, `pano_300_h270`, `pano_104_h090`: (a) bỏ kẹp
    MGP, (b) lấy kênh alpha phân lớp bằng mip gần nhất/`texelFetch`. Nếu một trong hai bớt lốm đốm thì nâng ưu tiên G23.
- Ước tính tổng **+0,5 %** (G23 có thể hơn nếu A/B xác nhận). Công sức **S**.

**G. G18 công trình điểm nhấn, G21 tường rào/lan can, G27 cầu/nước.** Cần mô hình: Meshy từ ẢNH TỰ CHỤP, theo quy trình
KNOWLEDGE. Ví dụ `pano_430_h135`, `pano_519_h045`, `pano_334_h000`. Ước tính **+1 %**. Công sức **XL**.

**Phát hiện phụ (phạm vi hẹp, cần chủ dự án xem):** theo luật của chủ dự án (15/07/2026), tên cửa hàng địa phương, kể cả tên
người, là ĐƯỢC PHÉP; chỉ cấm nhãn hiệu đã đăng ký (ngân hàng, chuỗi, hãng điện thoại…). Các tên như "BẾP GIA THỊNH",
"GIA HUY", "CHÁO TRAI", "CƠM VIỆT" (`js/shopsigns.js`, biển đặt tay `js/world.js:11503/13024`) là hợp lệ. Chỉ hai tên có dáng
nhãn hiệu cần chủ dự án xem lại: "EURO FASHION SHOP" (`pano_369_h180`) và có thể "TAKE OUT CAFE".

## 6. Kế hoạch sửa theo đợt (ưu tiên lợi trên công)

Mỗi đợt kết thúc bằng: chụp lại đúng các điểm bị ảnh hưởng (2 GPU, mỗi GPU 1 Chrome) → chấm DeepSeek với ≥ 20 điểm × 8 hướng
và nhóm đối chứng → Opus xem các cặp thay đổi nhiều nhất → `tools/diag.mjs` + `waterbfs` + `tour`.

| Đợt | Việc | Nhóm | Ước lợi TB | Công sức | Ai làm |
|---|---|---|---|---|---|
| **1 (1–2 ngày)** | Dò raycast "dí camera" + sửa khối che; nhãn "loại cảnh" cho ảnh thật (ngõ, lối có mái, lô trống, ven sông, trong cổng) và dựng lô trống/rào tôn; nhãn vạch 382 điểm + mặc định đường t không vạch; texture vỉa hè; A/B lốm đốm (trần mip, alpha phân lớp); ghim giờ/ánh sáng khi chụp | G01, G25, G11, G08, G23, G26, G24 (trần 3,8) | **+1,2 đến +2,3 %** | S–M | DeepSeek gắn nhãn (vision, ~$2); Opus viết công cụ dò + kiểm; DeepSeek F1 sửa mã rõ |
| **2 (1–2 tuần)** | Kiểm fp so với ảnh + bổ sung fp dải 20–40 m (DeepSeek vision theo `FP_ENUMS`) → chạy lại `process_buildings` (số tầng, màu, tuổi, phủ quyết nhà SINH); nhãn cây theo view → treemap; nhãn đời sống phố theo bên đường → props (cả sạp/quán cóc G14); mặt cắt đường theo `street_fit` | G09, G06, G19, G05, G04, G12, G14, G15 (trần 11,3) | **+3 đến +4,5 %** | L | DeepSeek gắn nhãn hàng loạt + F1/F4 sửa generator; Opus kiểm dữ liệu bằng script và ảnh |
| **3 (nhiều tuần)** | Thư viện mô-đun mặt tiền mới + chọn mô-đun theo fp thay hash (cửa vòm, chớp gỗ, phào, ban công sâu, bay mở có chiều sâu); mẫu xe đa dạng; cây tán rộng, cau đúng chỗ; tường rào, lan can; công trình điểm nhấn bằng Meshy từ ảnh tự chụp | G02, G10, G17, G21, G18, G27, G16, G22 (trần 7,1) | **+2 đến +3 %** | XL | Opus thiết kế; DeepSeek F4 cho mã; chủ dự án chụp ảnh thật |

Mỗi nhóm chỉ nằm ở MỘT đợt: G02 (mặt tiền) ở đợt 3 vì phần thiếu là mã dựng, G14 (đời sống buôn bán) ở đợt 2 vì đi cùng nhãn
đời sống phố. Cộng dồn: **từ 54 % lên khoảng 60–64 %** (thang DeepSeek), tương đương Opus khoảng 5–5,3 sau khi trừ lệch dải
giữa. Đợt 1 tính đúng theo phương pháp: trần hồi quy 3,8 × tỉ lệ sửa được 30–60 %. Đợt 2 và 3 lấy ở mức thấp của khoảng đó
(khoảng 27–42 % trần), vì trần các nhóm chồng nhau (R² 0,49, các nhóm tương quan) và đòn bẩy B đã hạ. Sai số ±50 %.

## 7. Khả thi đạt ≥ 80 %: đánh giá trung thực

1. **Hiện tại không view nào ≥ 80 %, view tốt nhất 73 %.** Những view tốt nhất đều là cảnh hình học đơn giản: cầu, kè sông, phố
   cây thẳng. Phố buôn bán dày đặc, tức phần lớn trung tâm, chỉ đạt 50–60 %.
2. **Thang chấm hiện tại gần như không cho ≥ 80 %:** đề bắt ít nhất 3 lỗi; hồi quy cho trần khoảng 80 kể cả khi sửa mọi lỗi. Mẫu
   kiểm cho thấy DS 80 % chỉ tương đương Opus khoảng 6,9 điểm. "≥ 80 % theo DeepSeek" không có nghĩa là "giống ảnh 80 %" theo mắt
   người.
3. **Những gì mã và dữ liệu làm được** (không cần ảnh Google làm texture): đúng chỗ có nhà hay không, chiều cao, khối, màu tường,
   kiểu mặt tiền, vạch đường, vật liệu vỉa hè, cây theo từng cây, mật độ xe và sạp. Phần này chiếm khoảng 2/3 điểm mất và đưa được
   lên khoảng 60–64 %.
4. **Những gì cần thứ khác:**
   - (a) Mặt nhà giống thật từng viên gạch, vết ố, biển: cần **ảnh tự chụp** làm texture (cấm ảnh Google), không thể làm cho 43 k
     nhà, chỉ làm được cho vài phố chính.
   - (b) Công trình đặc biệt: **mô hình Meshy** từ ảnh thật tự chụp.
   - (c) Biển hiệu: **luật cấm thương hiệu thật** khiến biển không bao giờ khớp chữ, nên trần của thành phần mặt tiền bị chặn.
   - (d) Xe, người, sạp hàng là tạm thời, mỗi ảnh một khác.
5. **Đề xuất mục tiêu:**
   - **Toàn thành phố: TB ≥ 60 % theo DeepSeek, 0 view < 35 %, ≥ 50 % số view ≥ 60 %.** Đo được và đạt được sau đợt 1–2.
   - **≥ 80 %:** chỉ cho một danh sách "góc điểm nhấn" (khoảng 20–40 view: Nhà hát lớn, phố Tam Bạc, cầu, Nhà thờ lớn…), làm
     thủ công bằng ảnh tự chụp, Meshy và dữ liệu từng nhà, rồi chấm bằng đề mới không bắt tối thiểu 3 lỗi, có Opus kiểm.

## 8. Tệp dữ liệu, công cụ, chi phí

- `C:/Users/Admin/hp-world-work/pano_full/report/`:
  - `stats.json`: phân bố, ngưỡng, thành phần, hướng, vùng, hệ × mức, view/điểm tốt và tệ nhất;
  - `per_view.csv`, `per_pano.csv` (có X, Z);
  - `issues_all.jsonl`: 30.814 lỗi, mỗi lỗi một dòng;
  - `clusters/`: taxonomy theo mảng, phân loại từng lỗi `assign.json`, `counts.json`, `groups.json`;
  - `groups_final.json`: 28 nhóm, đếm lại, hồi quy điểm mất, ví dụ;
  - `opus_check.json` + `opus_sheets/`: 40 view Opus chấm + 10 view phản biện (nhóm `spot`; `agreement.spot`, `agreement["random+spot"]`);
  - `geom_check.json`: khoảng cách camera tới nhà RB theo từng view;
  - `map.png`.
- Công cụ (commit cùng báo cáo này):
  - `tools/qa/pano_stats.py` + `tools/qa/pano_mapbg.mjs`: thống kê và bản đồ;
  - `tools/ai/ds_pano_cluster.mjs`: DeepSeek gom cụm (test `tests/ai/ds_pano_cluster.test.mjs`);
  - `tools/qa/pano_groups.py`: đếm lại và hồi quy;
  - `tools/qa/pano_geom_check.mjs`: tia camera tới footprint.
  - Lệnh chạy lại:
    `python tools/qa/pano_stats.py <ds> <report>` →
    `node tools/ai/ds_pano_cluster.mjs --issues <report>/issues_all.jsonl --out <report>/clusters` →
    `python tools/qa/pano_groups.py <report>` →
    `node tools/qa/pano_geom_check.mjs <report>/per_view.csv <report>/geom_check.json`.
- Chi phí DeepSeek: chấm $11,34 (đề v3, suy luận bật, trúng giờ cao điểm một phần) + gom cụm $1,24 + hiệu chuẩn $0,93.
  Opus: điều phối, kiểm mã, chấm 40 + 10 view.
