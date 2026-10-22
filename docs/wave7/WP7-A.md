# WP7-A — Dữ liệu nhà theo ảnh (đợt 7, bản GỌN: A1–A4)

Nhánh `w7a` từ `dot3` 1b821a8 (KHÔNG từ 7cfb406 của kế hoạch — mọi con trỏ dòng đã dò lại). Chỉ sửa bộ sinh
(`tools/process_buildings.mjs`, `tools/gen_facade_fp.mjs`, `tools/parcels_ev.mjs`) + `js/parcels.js` (cổng trang trọng); tệp
sinh (`js/buildings_real.js`, `audit/facade_fp.json`, `js/herokit_data.js`, `js/view_evidence.js`) chỉ qua chuỗi sinh lại.

## Chuỗi sinh lại (chạy 2 lần, md5 bằng nhau)

```bash
node tools/gen_facade_fp.mjs --collect audit/pano_read_v1 audit/fp_plan.json   # + cột 'mono' (đuôi obs + open)
node tools/process_buildings.mjs [--dump x.json]                                 # x_split.json, x_realveto.json(+_all), x_compound.json
node tools/gen_herokit.mjs audit/pano_read_v1 audit/fp_plan.json && node tools/check_herokit.mjs
node tools/gen_view_evidence.mjs
```
Kịch bản: `C:/Users/Admin/hp-world-work/wave7/a_work/chain.sh <nhãn>`.

## A1 — Tách dãy gộp (bước 10c `splitRows`, `tools/row_split.mjs`)

- Ứng viên: nhà có vân tay ảnh mà luật `partial` của applyFP bắn (mặt phố > max(2·widthM, widthM+6)) + khối thật > 600 m² mặt phố
  ≥ 18 m có ≥ 2 quan sát nhà ống (A3d). Bỏ: công trình/khuôn viên neo/địa danh/OSM có tên/cao ốc tallObs/khối thấp; dãy mà
  < 50 % trọng số quan sát là nhà ống/cũ/thuộc địa.
- Trục tách: cạnh mặt phố dài nhất; nhà KHÔNG có cạnh mặt phố (đa số — 620/815 dãy partial lùi > 1,5 m sau facadeLine) → cạnh DÀI
  (thoả điều kiện partial) nhận nhiều điểm chạm tia ảnh nhất. Chọn cạnh đầu hồi ⇒ không tách được (mọi điểm chạm ở góc).
- `mapFacadeFP(..., { keepPts })` trả `per` (điểm chạm từng tia) → mỗi quan sát chiếu lên trục ⇒ [s0, s1] (chỉ điểm ≤ 2,5 m
  ngang khỏi cạnh). Màu tường ≈ màu nền biển (ΔRGB < 40) ⇒ coi như không rõ (như mapFacadeFP).
- `planRowCuts`: cắt ở trung điểm 2 quan sát liền kề KHÁC nhau (tường ΔRGB ≥ 40 / số tầng / trệt) cách ≥ 3 m; siết nhóm về bề
  rộng nhà (trung vị dưới widthM, + ≤ 3 m), phần dư ≥ 3 m thành lô "dư"; bắt đỉnh ≤ 0,5 m; lô < 3 m bị gộp. Khối A3d không có
  quan sát khác nhau → chia đều theo widthM trung vị (3,5–8 m).
- `splitPolyAtCuts` (Sutherland–Hodgman theo dải vuông góc trục) → mảnh qua ĐÚNG phép làm tròn + kiểm hợp lệ bước 9d
  (`normPiece`: chữ nhật lượng tử RBR1 hoặc đa giác lưới 0,1 m, strictSimple, ≥ 6 m², bề hẹp ≥ 1,2 m) — bản đầu thiếu bước này
  ⇒ 1 footprint tự cắt sau encode (process_buildings dừng ở kiểm encode/decode).
- Lô có quan sát: `mapFacadeFP` LẠI trên hình mới ⇒ vân tay riêng (màu/tầng/trệt/biển/mái hiên). Lô dư: vân tay dãy cũ ở chế
  độ partial ép (`b.fpForce`) — như hành vi cũ cho cả dãy.
- **Cách làm F4** (PHOI_HOP): Opus viết spec + 18 kiểm thử chấp nhận MÙ (`a_work/f4/acc/a1.accept.test.mjs`), DeepSeek 2 đề
  (spec / spec + ghi chú cài đặt). Ứng viên 2 lần đầu trượt vì `git worktree add` song song ĐUA khoá (2 bestof cùng repo cùng
  lúc) ⇒ chạy lại ứng viên 2 riêng. Cả hai đạt 18/18 sau khi Opus sửa 1 ca SAI CỦA KIỂM THỬ (A1-07: tâm quan sát trùng đúng
  biên lô — spec gán vào lô phải). 20.000 bộ dữ liệu ngẫu nhiên: `planRowCuts` hai ứng viên GIỐNG HỆT; `splitPolyAtCuts` chỉ
  khác đỉnh bắt đầu. Chọn ứng viên 1. $0,05 + $0,08.
- **BẪY thước đo** "≤ 15 % dãy còn ≥ 2 màu/tầng phân biệt" của kế hoạch: nhà ĐƠN hẹp (mặt phố ≤ 8 m) có ≥ 2 quan sát cũng có
  79,6 % ≥ 2 màu và 80,2 % ≥ 2 số tầng (nhiễu đọc ảnh: ánh sáng, ±1 tầng) ⇒ chỉ tiêu đó dưới mức nhiễu, không đạt được bằng
  bất kỳ phép tách nào. Thay bằng ĐỘ THUẦN = phần trọng số của cụm màu trội (ΔRGB < 40 quanh quan sát nặng nhất) / số tầng phổ
  biến nhất, so với mốc nhà đơn: `RB_META.stats.fp_split_purity`.

## A2 — Sắc độ tường ảnh (applyFP) + màu dãy rộng

- Sau kẹp sắc độ W3-C + nâng sáng: x = 1,45·S (S > 0,03), gối mềm: x ≤ 0,75·trần giữ, trên đó nén về ≤ 0,95·trần (trần theo
  hue W3-C 0,30 / 0,35 / 0,45). Kẹp cứng làm 10 % tường ảnh dồn ĐÚNG trần ⇒ bỏ.
- Dãy rộng không màu ảnh (mặt phố ≥ 3 bay, ≤ 5 T, nhà ống/cũ): `b.wall` = MODE có trọng số (1 − d/80) của tường ảnh cùng
  phố–cùng phía ≤ 80 m (bước 11e).

## A3 — Kiểm kê

- (a) **Khối ma 10 T chân cầu Hoàng Văn Thụ** (pano_282/312 h090): footprint OSM 242303134 "Kho hàng cảng Hải Phòng" 170×40 m
  nhận `tallObs` 10 T từ pano_283 h090 "cao ốc văn phòng/chung cư" (tia chạm kho ở 58 m, cao ốc thật ở sau). LUẬT sửa: tia
  quan sát cao ốc ĐI QUA kho/xưởng (`/kho|xưởng/` tên OSM, lớp industrial/warehouse) — không dừng, không gán.
- (b) Ki-ốt/lán: nhà đứng riêng (không sát nhà nào ≤ 0,3 m) và (ảnh nói lán/sạp/khác & ≤ 2 T & ≤ 150 m², hoặc < 35 m² có ảnh
  nói lán/sạp/khác, hoặc < 20 m² không quan sát) ⇒ 1 T mái tôn (bước 11d, TRƯỚC bước 12). Luật "< 35 m² không ảnh" thử trước bắt
  710 nhà (phần lớn nhà nhỏ trong ngõ) — quá tay, bỏ.
- (c) Phủ quyết nhà THẬT theo ảnh (bước 9e2, `photoVetoReal`, F4): xem mục riêng dưới.
- (d) Khối lớn nhà ống gộp: trong A1 (`fp_split_mega`).
- (e) Cao ốc xa: ≥ 2 quan sát (trước 3), ≥ 6 T (trước 8), floorsSure ≥ 50 % trọng số (`flSure` mới trong mapFacadeFP), nền ≥ 9·T.
- (f) Ảnh thấy mái tôn trên nhà ≤ 2 T ⇒ mái tôn sóng (2 mái, 1 mái nếu nền hẹp-sâu).

### A3c chi tiết

- Ứng viên: nhà thật không công trình/khuôn viên neo/địa danh/OSM tên/số tầng nguồn. KHÔNG lọc theo "mapFacadeFP gán quan
  sát": tia tới lô trống chạm footprint ma TRƯỚC ⇒ quan sát nhà phía sau lô bị gán nhầm cho nó (lọc đó bỏ 3.224/3.332 ứng viên).
- Bỏ khi tia ≤ 32 m thấy đất mở (`REAL_OPEN_KINDS`, KHÔNG tường/rào/tôn) ≥ 60 % và ≥ 4 tia, và (0 tia ủng hộ & ≥ 2 VIEW) hoặc
  (≤ max(2, 10 %) tia ủng hộ & ≥ 2 PANO); ≤ 600 m² (lớn hơn chỉ ghi), trần 150. Spec gốc (0 tia ủng hộ & ≥ 2 pano) ra 0 nhà:
  pano_534 h000/h045 (bãi sỏi bờ sông, game 3 nhà phố) có 2/24 tia trùng mép quan sát nhà xa, hai nhà còn lại chỉ 1 pano.

## A4 — Tường rào / cổng theo ảnh (bước 13b) + cổng trang trọng

- Mỗi dòng openGround tường xây / rào sắt / cổng (near/mid): 5 tia → điểm cắt mép sau vỉa hè (facadeLine + 0,3 m) của PHỐ CAMERA
  ĐỨNG (đoạn có |lệch ngang| nhỏ nhất) → bắn tiếp ≤ 30 m tìm nhà THẬT phía sau; nhà lùi 2–25 m (trung vị) và ≥ 2 VIEW ⇒ dãy tường
  dọc đúng bề ngang nhà (bỏ đoạn trong nhà / ≤ 3,5 m camera / trùng tường đã có), kiểu theo đa số (xây vs rào sắt), cổng ở điểm
  tia 'gate'. Gợi ý cổng áp cả cho tường ĐÃ CÓ (bước 7) — `WallSet.gateHints`/`hintOn` (dãy 6–10 m chỉ mang cổng khi ảnh thấy).
- Luật "bỏ tường rào SINH nơi ≥ 2 view thấy NHÀ GẦN không kèm tường/rào/cổng" (kế hoạch: pano_255 h180, pano_540 h135) chỉ còn
  ĐẾM (`compound_wall_flush_cand` = 80): duyệt ảnh — 2 ca động lực không đổi (hàng rào trong khung là đoạn khác) mà pano_084 h135
  hỏng (cổng + cửa cuốn sát hè thật ⇒ mất rào, lộ nhà biển đen; người đọc ảnh tả nhà SAU cổng là "near" mà không ghi cổng).
- Cổng MONUMENT (`RB_PARCELS.gates[4] = 4`, `js/parcels.js` 2 trụ 1 m cao 4,6 m + mũ trụ + dầm ngang + mặt đáy dầm + 2 cánh
  sắt/đỏ ≈ 54 tam giác): cột `mono` mới của `audit/facade_fp.json` (đuôi obs + open; 1 = `MONO_RX` quân đội/tượng đài/khải hoàn/nghi
  lễ/ngôi sao, 2 = `ORNATE_RX` trang trí/vòm lớn/portico — chỉ tính khi nhà sau là công sở). BẪY: 'gatehouse' (chòi gác trường)
  khớp nhầm — đã bỏ khỏi MONO_RX.

## Kết quả (22/10/2026, dot3 1b821a8 → w7a)

| Hạng mục | Số |
|---|---|
| Dãy gộp tách / lô | 608 dãy → 1.384 lô (939 có quan sát riêng, 445 dư); 4 khối A3d; không tách: 113 không có kế hoạch, 57 loại công trình, 55 không phải nhà ống, 24 hình học hỏng |
| Nhà | 43.292 → 44.059 (+767; RB_B64 +1,7 % byte) |
| Độ thuần màu (cụm trội) | nhà đơn 0,704 · dãy trước 0,652 · lô sau 0,702 ; số tầng 0,667 · 0,633 · 0,671 |
| Tường ảnh S trung vị | 0,087 → 0,128 (p25 0,055 → 0,081, p75 0,147 → 0,213); ở trần 5,9 % → 0 % |
| Phủ quyết nhà thật | 9 (cả 9 xác nhận trên ảnh ghép REAL|GAME đợt 6: pano_534 ×3, 382, 381, 077, 039, 231/232 ×2 — 2 ca "không thấy trong khung", vô hại) |
| Ki-ốt 1 T | 251 (< 20 m² đứng riêng, không ảnh) + 13 (ảnh lán/sạp) |
| Mái tôn theo ảnh | 191 · cao ốc xa nâng 2 · khối ma kho cảng (pano_282/312) hết |
| Tường/cổng theo ảnh | +132 dãy (1.465 m), dãy tường 340 → 470, cổng 147 → 206 (2 trang trọng) |
| Hero (gen_herokit) | 685 → 694; 34 hero giữ (`herokit_keep_v1`) mất vì tâm nhà dời khi tách dãy (khớp tâm ≤ 0,6 m) |

fb_probe (160 view chụp lại cùng phiên RTX 4060, traffic off; 112 view đổi > 2 % theo ab_select): khoảng cách S game–thật
−19,7 % (view bị ảnh hưởng), −25,5 % (60 view nhắm dãy tách), −14,1 % (100 view ngẫu nhiên); V −5,6 %; tông xám 0,499 → 0,478
(thật 0,419). Chỉ tiêu "−40 % riêng A" KHÔNG đạt: phần còn lại là shader (WP7-B B1 — dịch xám toàn cục, trần sắc độ).

Hiệu năng (24 góc chuẩn, tier 3, A/B cùng phiên, 2 lượt xen kẽ mỗi GPU): RTX 4060 lệnh vẽ +0,9 / −0,2 %, tam giác +1,7 / +0,6 %,
p95 bằng; Radeon 890M lệnh vẽ −0,1 / +1,2 %, tam giác +0,6 / +2,0 %, p95 −0,1 / −0,8 ms. hpReady: +0,57 / +0,65 s (4060), −0,52 /
+0,46 s (890M), lượt chụp 160 view −1,31 s ⇒ trung bình 5 cặp −0,03 s nhưng bước `fabric` của bootProfile tăng ỔN ĐỊNH ~+0,17 s
(+12 %: +13 % nhà có vân tay).

Duyệt ảnh REAL | TRƯỚC | SAU (30 view nhắm dãy tách + 12 view kiểm): tốt hơn rõ ~6 (dãy tách có trệt/biển riêng: pano_029 h180,
171 h315, 136 h090, 151 h135; khối ma 282/312; nhà bịa 534/382/039), hỏng 1 (pano_084 h135 — luật bỏ tường, đã tắt), còn lại như cũ.
Cổng trang trọng KHÔNG tới được pano_153 (tường khuôn viên Hải quân ở đó là `js/anchorwalls.js`, không phải RB_PARCELS).

## Sửa sau phản biện tích hợp (FIXER vòng 1, 22/10/2026)

| Phát hiện | Sửa | Số |
|---|---|---|
| A1 làm mất hero (trường pano_275 h135 thành 6 lô) | bước 10c: dãy có hero cả toà nhà (giữ hoặc ảnh, `tools/hero_prog.mjs`) không tách; hero cửa hàng sang lô chứa điểm tiêu (`RB_HERO_CARRY`) | dãy tách 608 → 589; keepGone 34 → 2; hero 694 → 706 |
| Cổng trang trọng 1 view (pano_208) + `MONO_RX` byte 0x08 | gợi ý trang trọng cần cụm ≥ 2 view; regex viết lại; cổng theo cụm thay vì trung bình | cổng kiểu 4: 2 → 1 |
| Nhà sau tường khuôn viên giữ biển | mọi nhà sau dãy tường mới: USE_HOME + ô khuôn viên + vân tay trệt 'home' không biển | 167 nhà (39 hết bán hàng) |
| Ki-ốt không ảnh hạ 251 nhà | nhánh không ảnh: khe ≥ 1,5 m, không OSM có tên | 251 → 107 |

Giám khảo ghép cặp 36 view (k = 2 đảo thứ tự): mặt tiền 4 / 4 / hoà 28 — thắng pano_547 h270, pano_088 h180/h135; thua pano_275 h135,
pano_345 h045 (hero trường/ngân hàng dot3 trở lại; bộ dựng hero mới là chỗ thua ảnh — việc của js/herokit.js, chưa làm).

## Sửa sau phản biện tích hợp (FIXER vòng 2, 22/10/2026)

| Phát hiện | Kết luận | Sửa / số |
|---|---|---|
| 2 hero cửa hàng ảnh dot3 mất sau tách dãy ((−66,7, 282,7), (336,8, −304,1)) | xác nhận; nguyên nhân thật là ngưỡng 25 m² (lô 21,7 / 20,9 m² CÓ quan sát cửa hàng), không phải điểm tiêu lệch lô | `gen_herokit` hero chuyển `CARRY_MIN_AREA` 15 m², thống kê `carrySmall` riêng; hero 706 → 708 |
| Chùa (−328,5, 261,7) mất do phiếu loãng | bác: ảnh pano_426 h135 là cổng trường THCS, hero chùa dot3 sai | không đổi |
| pano_275 h135 hero trường vẽ mặt xám trơn | đúng, việc bộ hero (js/herokit.js), ngoài bản gọn | để sau |

Giám khảo ghép cặp 6 view thấy 2 hero (k = 2 đảo thứ tự): mặt tiền sau 1 / trước 0 / hoà 5 (thắng pano_484 h270).

## Đợt 7 phần còn lại — sửa dữ liệu (22/10/2026, nhánh `w7ra`)

| Việc | Kết luận | Sửa / số |
|---|---|---|
| Góc tour `nhnn` (−293, −589) nhìn tường hông "KHOAN CẮT BÊ TÔNG" cách 5 m | KHÔNG do đợt 7: hình 11 nhà quanh đó TRÙNG BYTE ở 1b821a8 (trước đợt 7), ea2fb6e và dot3. Góc này xuất hiện từ lần gộp CÂY (2cd0962): điểm là ứng viên vòng dự phòng của tour, tia `THREE.Raycaster` KHÔNG chạm nhà fabric (đỉnh dựng trong shader) — trước đây một tán cây tình cờ chặn. Tường là nhà THẬT 13269 (khối nhà thuộc địa vàng trong khuôn viên tường, pano_221 h045; footprint Overture z −604..−578) lộ hông vì claim tay `ben_binh` (js/world.js) phủ 12 m dải nam của khối ⇒ citygen giết 5 lô (Overture phủ 74–91 %) | `tools/tour.mjs`: mọi tia còn đi bộ 2D trên `__hp.footprints.topAt` (nhà sống + khối địa danh, có chiều cao); `ben_binh` mép bắc −590 → −578 (5 lô sống lại) |
| A3b ki-ốt không ảnh còn hạ nhà ống mặt phố | pano_007 h315 (−617,9; 172,1) 19,6 m²: nhà 2 T trong dãy shophouse Quang Trung (khe ML 2,5 m) thành lán tôn 1 T | nhánh không ảnh bỏ nhà có cạnh ≤ 1,5 m facadeLine phố p/s/t/r/w: `kiosk_tiny` 107 → 100 |
| A4 gợi ý cổng chỉ xét ĐOẠN DÀI NHẤT của dãy (phản biện D3) | 131 gợi ý → 78 cổng có bằng chứng; cổng thứ 2 của khuôn viên / cổng trên đoạn ngắn bị bỏ | `WallSet.build`: gợi ý trên MỌI đoạn, mỗi gợi ý 1 cổng tại điểm tia, không chồng cổng; `RB_META.stats.parcels.hints` (đặt 62 / ngắn 3 / trùng 22); cổng có bằng chứng 78 → 83 |
| Gợi ý cổng trang trọng từ ghi chú NHÀ 'monumental … columns' | pano_078 h225/h270: hiên cột nhà văn hoá SAU rào sắt, trệt đọc nhầm 'gate' ⇒ cổng portal 4,6 m bịa (lộ ra sau sửa D3) | quan sát NHÀ chỉ nhận cờ trang trọng 1 (MONO_RX); cờ 2 (ORNATE) chỉ cho dòng openGround |
| Tường 13b chắn miệng ngõ OSM (niceToHave) | 27 mẫu 0,5 m | 13b để khe ở miệng ngõ (`alleyMouth`) |
| D6 `FPD.open` không chặn | facade_fp cũ không openGround ⇒ TypeError cuối chuỗi | `const OPEN = FPD.open \|\| []` |
| D7/D9/D16 kiểm thử | W7D-14 đỏ ở worktree sparse; kiểu 4 ⇒ ev chưa khoá; test tính năng xanh khi tính năng chết | W7D-14 skip khi thiếu audit/; `tests/wave7_rest.test.mjs` (W7R-01..05) |
