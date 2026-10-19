# So sánh game với ảnh Street View thật: 551 điểm × 8 hướng (19/10/2026)

Báo cáo cho chủ dự án. Bản game được chụp là nhánh `dot3` (gộp vào nhánh chụp ở commit `e9d6b6e`). Giám khảo là
DeepSeek-V4.1-Flash, đề `tools/ai/pano_compare_prompt.md` v3, bật suy luận. Opus điều phối và kiểm lại.
Mọi số liệu máy đọc được nằm ở `C:/Users/Admin/hp-world-work/pano_full/report/` (danh sách tệp ở §8).

## 1. Kết luận ngắn

- **Đã phủ đủ 100 %:** 4.408/4.408 ảnh thật đều có ảnh game cùng vị trí, cùng hướng và cùng góc nhìn, và đều đã được chấm.
- **Mức khớp trung bình là 54,4 %.** Tính trên 4.385 view có ảnh thật dùng được, trung vị 56 %. Tính theo điểm (trung bình
  8 hướng), trung bình cũng là 54,4 %. Quy sang thang Opus 0–10 thì vào khoảng **5,3**. Opus tự chấm mẫu kiểm tra thì thấp
  hơn khoảng 0,5 điểm, tức khoảng **4,8**.
- **Số view hoặc điểm đạt ≥ 80 %: không có (0/4.385 view, 0/549 điểm).** View cao nhất được 73 %, điểm cao nhất được 64 %.
  Chỉ 8 view đạt ≥ 70 %. Có 1.179 view (27 %) đạt ≥ 60 %, nhưng chỉ 25 điểm (4,6 %) có trung bình ≥ 60 %.
- **Nguyên nhân lớn nhất không phải "thiếu đồ trang trí".** Đứng đầu là các lỗi ở cấp cả cảnh: dữ liệu nhà sai hoặc thiếu,
  khối nhà dí sát camera, hoặc ảnh thật chụp ở chỗ game không dựng (ngõ, lối đi có mái, lô đất trống, trong cổng trường).
  Sau đó đến chiều cao nhà, cây đường phố và chương trình mặt tiền. Xem §5.
- **Về khả thi:** dùng mã và dữ liệu (không dùng ảnh Google làm texture) thì mục tiêu thực tế là **TB khoảng 62–65 %** sau 3
  đợt sửa. **Đạt ≥ 80 % trên diện rộng là KHÔNG khả thi** với phong cách low-poly sinh thủ tục cộng luật cấm tên thương hiệu
  thật. Chỉ có thể nhắm ≥ 80 % cho một bộ vài chục góc "điểm nhấn", và cần ảnh tự chụp, mô hình Meshy, dữ liệu từng nhà. Xem §7.

## 2. Bằng chứng phủ 100 %

| Bước | Số lượng | Kiểm tra |
|---|---|---|
| Ảnh thật `audit/550_pano_dai_trung_tam_hai_phong/<pano>_hHHH_p0.jpg` | 551 điểm × 8 hướng = **4.408** | `views_all.json` sinh từ danh sách tệp |
| Ảnh game `pano_full/game/*.png` (1280×634) | **4.408**, không thiếu ảnh nào | Có ảnh cho mọi tên ảnh thật; không ảnh đen hoặc trống; 0 lỗi JS (22 lô, `game/_chunks.jsonl`) |
| Ảnh ghép REAL\|GAME cùng FOV `pano_full/pairs/*.jpg` | **4.408** (+ `_manifest.json`) | `tools/qa/pano_pair.py` (FOV ảnh thật đo f = 478 px, KNOWLEDGE §8b) |
| Phán quyết DeepSeek `pano_full/ds/*.json` | **4.408**, `_summary.csv` 4.408 dòng, cùng đề v3 | 30.814 lỗi được liệt kê; $11,34 |

Chụp bằng **cả hai GPU cùng lúc**: RTX 4060 làm 3.088 view, Radeon 890M làm 1.320 view và giúp phần đuôi. Mỗi GPU có khoá
riêng và chỉ chạy 1 Chrome, nên tổng cộng không quá 2 Chrome. Mất 0,85 giờ, máy không lỗi driver và không màn hình xanh.

Có 23 view bị loại khỏi số "sạch" vì ảnh thật hỏng: trang YouTube (pano_001_h000), ảnh tối hoặc trong nhà
(pano_263 và pano_264 hỏng cả 8 hướng), sai cảnh. Danh sách ở `stats.json → excluded`. Có 1 view game bị cờ hỏng là
pano_095_h270. Vì vậy số điểm tính trung bình là 549 (cần ít nhất 4 hướng dùng được).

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

Opus tự xem 40 ảnh ghép, xáo thứ tự: 15 view DeepSeek chấm tệ nhất, 15 view ngẫu nhiên, 10 view chấm tốt nhất. Opus chấm
thang 0–10 giống lượt hiệu chuẩn, rồi so với % của DeepSeek đã quy đổi (`opus10 ≈ 0,093·% + 0,23`).
Chi tiết ở `report/opus_check.json`; ảnh ở `report/opus_sheets/`.

| Nhóm | n | DS TB | DS quy đổi | Opus TB | Lệch (DS − Opus) | MAE | Pearson | Spearman |
|---|---|---|---|---|---|---|---|---|
| Cả mẫu | 40 | 44,3 % | 4,35 | 3,83 | **+0,53** | 0,57 | **0,96** | **0,95** |
| 15 tệ nhất | 15 | 18,5 % | 1,95 | 1,70 | +0,25 | 0,34 | 0,44 | 0,46 |
| 15 ngẫu nhiên | 15 | 53,1 % | 5,17 | 4,40 | **+0,77** | 0,79 | 0,69 | 0,60 |
| 10 tốt nhất | 10 | 70,0 % | 6,74 | 6,15 | +0,59 | 0,59 | 0,66 | 0,67 |

Kết luận về độ tin:
1. **Thứ hạng: tin được.** 15/15 view DeepSeek chấm tệ nhất đúng là tệ thật (Opus ≤ 3). 9/10 view chấm tốt nhất được Opus ≥ 6.
   Trên toàn dải, tương quan là 0,96.
2. **Mức tuyệt đối: DeepSeek chấm cao hơn.** Sau quy đổi, DeepSeek cao hơn Opus khoảng 0,5 điểm (khoảng 5 %); ở dải giữa thì cao
   hơn 0,8. Đường khớp trên mẫu này là `opus ≈ 0,085·% + 0,06`, nên DS 80 % chỉ tương đương Opus khoảng 6,9 chứ không phải 7,7.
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
| G06 | Chiều cao, số tầng, đường chân trời | 1.839 / 1.614 (37 %) | **1,8** | Hợp lý: vân tay mặt tiền (có `floors`) chỉ phủ 4.738/43.372 nhà | dữ liệu |
| G02 | Chương trình mặt tiền: ít mô-đun, chọn theo hash | 2.113 / 1.870 (43 %) | **1,7** | Đúng: `groundModule()` dùng hash; chỉ 10,9 % nhà có vân tay | mã + dữ liệu |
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
| G11 | Vạch kẻ đường | 1.804 / 1.776 (41 %) | 0,6 | **Đúng**: `roadnet.js:1174–1175` mặc định tim vàng + mép trắng cho đường s/t rộng ≥ 8 m; nhãn ảnh chỉ có ở 169/551 điểm | dữ liệu |
| G17 | Mô hình cây (tán thưa, cau, đa) | 1.500 / 1.478 | 0,6 | Hợp lý | mô hình |
| G16 | Mái che, bạt | 737 / 684 | 0,6 | Hợp lý | mã |
| G20 | Hình học biển: quá to, lơ lửng, sai bay | 611 / 597 | 0,4 | Hợp lý | mã |
| G25 | Công trường, đổ nát, đất hoang bị "làm sạch" | 233 / 215 | 0,3 | Đúng (ví dụ 125, 126: lô quây tôn thành chợ) | dữ liệu |
| G27 | Nước (màu, độ rộng), kết cấu cầu | 325 / 255 | 0,3 | Hợp lý | mô hình |
| G23 | Mặt tiền lốm đốm, nhiễu hạt | 269 / 260 | 0,2 | **DS sai** "do mipmap": atlas đã `LinearMipmapLinear` + anisotropy 8. Nguyên nhân CHƯA rõ | mã |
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
- **Cách sửa:** mở rộng `tools/gen_facade_fp.mjs` sang MỌI mặt nhà nhìn thấy trong 4.408 ảnh. DeepSeek vision gắn thuộc tính
  từng nhà theo đúng enum `FP_ENUMS`, khoảng $0,002/ảnh. Sau đó chạy lại `process_buildings`; nhà SINH nào nằm ở chỗ ảnh thấy
  đất trống, công trường hoặc nhà thấp thì phải bị phủ quyết (thêm phủ quyết `gap_veto_*` mới).
  Thêm mô-đun còn thiếu (cửa vòm, cửa chớp gỗ, phào, ban công sâu) và **bay mở có chiều sâu** (lõm vào, có đồ bên trong) thay
  cho hình vẽ phẳng.
- Ước tính **+2,5 đến +3,5 %**. Công sức **L–XL**.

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
- `js/roadnet.js:1174–1175`: đường cấp s/t rộng ≥ 8 m mà không có nhãn ảnh thì được mặc định **tim vàng đứt + mép trắng**.
  `ROAD_MARK_LABELS` mới có 169/551 điểm.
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
- G23: phải chụp 1–2 góc cận (`pano_300_h270`, `pano_104_h090`) để tìm mô-đun gây nhiễu (nghi họa tiết hoa gió hoặc lưới đục
  lỗ có tần số quá cao) trước khi sửa.
- Ước tính tổng **+0,5 %**. Công sức **S**.

**G. G18 công trình điểm nhấn, G21 tường rào/lan can, G27 cầu/nước.** Cần mô hình: Meshy từ ẢNH TỰ CHỤP, theo quy trình
KNOWLEDGE. Ví dụ `pano_430_h135`, `pano_519_h045`, `pano_334_h000`. Ước tính **+1 %**. Công sức **XL**.

**Phát hiện phụ (cần chủ dự án xem):** game đang hiện **tên cửa hàng thật** lấy từ dữ liệu biển, ví dụ "BẾP GIA THỊNH"
(`pano_169_h000`), "GIA HUY", "CHÁO TRAI" (`pano_150_h090`), "EURO FASHION SHOP" (`pano_369_h180`), "TAKE OUT CAFE",
"CƠM VIỆT" (`pano_536_h270`). Nếu luật "cấm tên thương hiệu thật trên biển" áp cho cả tên cửa hàng thì `js/shopsigns.js` /
`js/brands.js` cần lọc thêm. Việc này kéo G03 xuống chứ không lên.

## 6. Kế hoạch sửa theo đợt (ưu tiên lợi trên công)

Mỗi đợt kết thúc bằng: chụp lại đúng các điểm bị ảnh hưởng (2 GPU, mỗi GPU 1 Chrome) → chấm DeepSeek với ≥ 20 điểm × 8 hướng
và nhóm đối chứng → Opus xem các cặp thay đổi nhiều nhất → `tools/diag.mjs` + `waterbfs` + `tour`.

| Đợt | Việc | Nhóm | Ước lợi TB | Công sức | Ai làm |
|---|---|---|---|---|---|
| **1 (1–2 ngày)** | Dò raycast "dí camera" + sửa khối che; nhãn "loại cảnh" cho ảnh thật (ngõ, lối có mái, lô trống, ven sông, trong cổng) và dựng lô trống/rào tôn; nhãn vạch 382 điểm + mặc định đường t không vạch; texture vỉa hè; tìm nguyên nhân lốm đốm; ghim giờ/ánh sáng khi chụp | G01, G25, G11, G08, G23, G26, G24 | **+2 đến +3 %** | S–M | DeepSeek gắn nhãn (vision, ~$2); Opus viết công cụ dò + kiểm; DeepSeek F1 sửa mã rõ |
| **2 (1–2 tuần)** | Vân tay mặt tiền cho mọi nhà nhìn thấy (DeepSeek vision theo `FP_ENUMS`) → chạy lại `process_buildings` (số tầng, màu, kiểu, phủ quyết nhà SINH); nhãn cây theo view → treemap; nhãn đời sống phố theo bên đường → props; mặt cắt đường theo `street_fit` | G09, G06, G02, G19, G05, G04, G12, G14, G15 | **+4 đến +5 %** | L | DeepSeek gắn nhãn hàng loạt + F1/F4 sửa generator; Opus kiểm dữ liệu bằng script và ảnh |
| **3 (nhiều tuần)** | Thư viện mô-đun mặt tiền mới (cửa vòm, chớp gỗ, phào, ban công sâu, bay mở có chiều sâu); bộ đồ quán, xe đa dạng; cây tán rộng, cau đúng chỗ; tường rào, lan can; công trình điểm nhấn bằng Meshy từ ảnh tự chụp | G02, G10, G14, G17, G21, G18, G27, G16, G22 | **+2 đến +3 %** | XL | Opus thiết kế; DeepSeek F4 cho mã; chủ dự án chụp ảnh thật |

Cộng dồn: **từ 54 % lên khoảng 62–65 %** (thang DeepSeek), tương đương Opus khoảng 5,5–6. Số trên mỗi đợt là ước lượng: trần
hồi quy nhân với tỉ lệ sửa được thực tế (30–60 %), sai số ±50 %.

## 7. Khả thi đạt ≥ 80 %: đánh giá trung thực

1. **Hiện tại không view nào ≥ 80 %, view tốt nhất 73 %.** Những view tốt nhất đều là cảnh hình học đơn giản: cầu, kè sông, phố
   cây thẳng. Phố buôn bán dày đặc, tức phần lớn trung tâm, chỉ đạt 50–60 %.
2. **Thang chấm hiện tại gần như không cho ≥ 80 %:** đề bắt ít nhất 3 lỗi; hồi quy cho trần khoảng 80 kể cả khi sửa mọi lỗi. Mẫu
   kiểm cho thấy DS 80 % chỉ tương đương Opus khoảng 6,9 điểm. "≥ 80 % theo DeepSeek" không có nghĩa là "giống ảnh 80 %" theo mắt
   người.
3. **Những gì mã và dữ liệu làm được** (không cần ảnh Google làm texture): đúng chỗ có nhà hay không, chiều cao, khối, màu tường,
   kiểu mặt tiền, vạch đường, vật liệu vỉa hè, cây theo từng cây, mật độ xe và sạp. Phần này chiếm khoảng 2/3 điểm mất và đưa được
   lên khoảng 62–65 %.
4. **Những gì cần thứ khác:**
   - (a) Mặt nhà giống thật từng viên gạch, vết ố, biển: cần **ảnh tự chụp** làm texture (cấm ảnh Google), không thể làm cho 43 k
     nhà, chỉ làm được cho vài phố chính.
   - (b) Công trình đặc biệt: **mô hình Meshy** từ ảnh thật tự chụp.
   - (c) Biển hiệu: **luật cấm thương hiệu thật** khiến biển không bao giờ khớp chữ, nên trần của thành phần mặt tiền bị chặn.
   - (d) Xe, người, sạp hàng là tạm thời, mỗi ảnh một khác.
5. **Đề xuất mục tiêu:**
   - **Toàn thành phố: TB ≥ 62 % theo DeepSeek, 0 view < 35 %, ≥ 50 % số view ≥ 60 %.** Đo được và đạt được sau đợt 1–2.
   - **≥ 80 %:** chỉ cho một danh sách "góc điểm nhấn" (khoảng 20–40 view: Nhà hát lớn, phố Tam Bạc, cầu, Nhà thờ lớn…), làm
     thủ công bằng ảnh tự chụp, Meshy và dữ liệu từng nhà, rồi chấm bằng đề mới không bắt tối thiểu 3 lỗi, có Opus kiểm.

## 8. Tệp dữ liệu, công cụ, chi phí

- `C:/Users/Admin/hp-world-work/pano_full/report/`:
  - `stats.json`: phân bố, ngưỡng, thành phần, hướng, vùng, hệ × mức, view/điểm tốt và tệ nhất;
  - `per_view.csv`, `per_pano.csv` (có X, Z);
  - `issues_all.jsonl`: 30.814 lỗi, mỗi lỗi một dòng;
  - `clusters/`: taxonomy theo mảng, phân loại từng lỗi `assign.json`, `counts.json`, `groups.json`;
  - `groups_final.json`: 28 nhóm, đếm lại, hồi quy điểm mất, ví dụ;
  - `opus_check.json` + `opus_sheets/`: 40 view Opus chấm;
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
  Opus: điều phối, kiểm mã, chấm 40 view.
