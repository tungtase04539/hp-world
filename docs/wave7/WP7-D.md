# WP7-D — bộ kiểu nhà (hero mặt nạ mặt, công trường, biển phủ màu ảnh) + sửa trường pano_275 h135

Nhánh `w7rd` từ dot3 `848061d`. Tệp: `js/herokit.js`, `js/herokit_data.js` (SINH), `tools/gen_herokit.mjs`, `js/world.js` (CHỈ khối
SHOP_SIGNS), `js/cellsink.js` (một vòng lặp — xem §1, ngoài danh sách tệp ban đầu của WP7-D vì nguyên nhân gốc nằm ở đó),
`tests/wave7_herokit.test.mjs` (mới). Sinh lại: `node tools/gen_herokit.mjs audit/pano_read_v1 audit/fp_plan.json` (2 lần, md5 bằng nhau).

## 1. pano_275 h135 "hero trường thành tường xám trơn" — NGUYÊN NHÂN GỐC: 2 nhà ô chặn nhau trong cellsink

- Nhà hero trường b29606 (dãy 43 × 9 m, 3 tầng, sát vỉa hè Hai Bà Trưng — đúng ảnh 275 h090/h135/h180) bị `citygen` GIẾT
  (`claimOverlapFrac` 0,29 > 0,2) vì nhà ô dựng tay `tx_school` ('TH NGUYỄN VĂN TỐ', world.js TX3) còn giữ. Khung game chỉ còn sân
  trống + rào + khối trường dựng tay lùi 20 m + tường hông nhà sau (tường "xám trơn"). Bộ hero (herokit.js) chưa từng chạy ở đây.
- `cellsink` bước 3c đáng lẽ GỠ `tx_school` (tên 'school', hero trường trong 45 m, 43 % khối đặc trên nhà hero) nhưng luật "nhà ô
  KHÁC còn giữ đè > 15 % nhà hero" tính cả nhà ô `v6_hbt_thuvien151` — mà chính nó cũng đang được gỡ, và ngược lại ⇒ CHẶN NHAU,
  cả hai giữ, cả hai nhà hero (b29606, b29597) chết.
- Sửa: tập gỡ tính tới ĐIỂM BẤT ĐỘNG — chỉ nhà ô không thuộc tập gỡ mới chặn. Toàn thành phố: thêm đúng 6 nhà ô gỡ (3 cặp chặn
  nhau: tx_school + v6_hbt_thuvien151; cb_techcombank + v2_nhahoi trên hàng cột b1844 (pano_524/525); dl_caooc_ldh + s4_caooc_ldh
  trùng nhau trên văn phòng b2477 (pano_509/357/358)); nhà thật chết 6.103 → 6.095.
- Xem REAL|OLD|NEW: 275 h135 nay là dãy trường thuộc địa 3 tầng sát vỉa hè (ảnh đúng vậy); 525 h270 hàng cột thay khối hồng dựng
  tay; 509 h270 văn phòng kính sau tường thay hộp xanh nhạt.

## 2. D1 mặt nạ mặt (gen_herokit `faceMask` → HERO[i][8]; herokit `heroFaceOK`)

- Mỗi quan sát chạm nhà hero: điểm chạm ≈ pano + hướng tâm quan sát × d → cạnh footprint gần nhất → pháp tuyến ngoài → cung 22,5°.
  ĐỒNG Ý = quan sát cùng chương trình (≤ 60 m); CHỐNG = quan sát ≤ 30 m kiểu tube/tube_old không chương trình. Cung chống khi
  chống ≥ 0,15 và > 2 × đồng ý (cung ± 1). Chỉ trường/văn phòng/ngân hàng/khách sạn/cửa hàng/hàng cột; hero giữ (tệp keep) không
  có mặt nạ = không lọc.
- Runtime: `buildHero` CHỈ bỏ mặt phố ở cung chống (vòng 1 "chỉ mặt đồng ý" làm mất dải biển lô cạnh của dãy ngân hàng pano_354 —
  điểm chạm quan sát rơi vào cạnh hông; giám khảo 76/53 → vòng 2 79/47). Hết mặt → không dựng đồ 3D (kiểu dựng/màu/bộ trệt của citygen vẫn theo chương trình — tách theo MẶT cần sửa citygen, việc B6).
- Số: 548 hero có mặt nạ, 153 có cung chống, 50 không cung đồng ý (quan sát xa) → không lọc.

## 3. D3 công trường (chương trình 'site', chỉ số 10 — KHÔNG thêm vào tools/hero_prog.mjs vì process_buildings 10c dùng chung)

- Nhà chưa có hero, ≥ 2 quan sát 'construction' (≤ 60 m, ≥ 2 view) chiếm ≥ 67 % trọng số quan sát gần: 10 nhà (37 bị loại vì yếu; vòng 1 dùng 50 % → 13 nhà, gồm footprint
  gộp nhà thuốc + công trình kề pano_357 — giàn giáo dựng trước nhà thuốc).
- Bộ dựng: lưới che 3D ô U_NET cách tường 0,86 m (toàn mặt 60 % / nửa trên 40 %), ống giáo đứng mỗi ~2 m + thanh ngang mỗi 2 m
  (ô chi tiết), cẩu tháp khi ghi chú nói crane/cẩu và nhà ≥ 5 tầng (hiện 0 nhà: các "tower crane" trong ghi chú cảng 282/283/348
  là cao ốc XA > 60 m).
- KHÔNG làm: dữ liệu OSM 'construction' dưới nhà không dùng được (raster landuse đè lớp BLD lên nhà) ⇒ chỉ dựa ảnh; gỡ kiểu RS.CONS
  khỏi nhà ảnh không xác nhận (pano_266) là luật kiểu dựng của citygen (B6). Kho cảng/cẩu cổng: chỉ 4 nhà kho IND có ghi chú
  kho/xưởng, 1 có cẩu (176, −950) — chỗ đó world.js đã dựng tay cẩu chân đế ⇒ bỏ (không đáng rủi ro).

## 4. D2 trang trí thuộc địa — ĐÃ CÓ (W4-C `classicKit` trong citygen)

- `citygen.classicKit` đã dựng cho MỌI mặt phố kiểu RS.COL/RS.NEO/VILLA: gờ phào mái nhô 0,36 m (ô D_CORN), gờ tầng 0,13 m, trụ áp
  mỗi ranh bay; lan can mái con tiện/gờ phào do shader parapet (P_COL/P_BALU). Đã thử cờ trang trí trên 45 hero thuộc địa — trùng
  bộ trên ⇒ BỎ. Chỗ hổng thật là nhà ảnh nói colonial/neo mà citygen không dựng RS.COL (B6 "colonial upper set") — việc WP7-B.
- Không thêm chương trình 'di sản' cho nhà không phải hero: mọi nhà có chương trình bị citygen tắt chi tiết fabric (ban công, điều
  hoà, mái hiên, biển dọc, đồ mái — các nhánh `!HPg`) ⇒ hỏng hơn được.

## 5. D4 biển phủ SHOP_SIGNS (chỉ khối SHOP_SIGNS của world.js)

- Nền ô atlas biển = màu nền biển ẢNH của nhà được neo (RBF1 bg, `fabricData().fp`) thay bảng 6 màu; chữ tối trên nền sáng
  (độ chói > 150/255), sáng trên nền tối.
- Vân tay nhà nói KHÔNG biển (size 'none') → không neo biển lên nhà đó (thử ứng viên kế, ≤ 4).
- Giữ regex `_BRAND` + cổng `build_pages` signCallLiterals. Kiểm thử `tests/wave7_herokit.test.mjs` D4-01..03: mọi chữ SHOP_SIGNS là
  từ chung/địa danh (0 ngoài danh sách), quét thương hiệu 0, khối giữ lưới an toàn.

## 6. Đo (thư mục `hp-world-work/wave7/rest/dwork/`)

- **Chọn view theo dữ liệu**: view ≤ 60 m, nón ± 50° quanh (a) 4 điểm nhà ô/nhà thật đổi (cellsink), (b) 119 hero có mặt phố
  (cạnh FRONT) bị mặt nạ bỏ, (c) 13 công trường; + 150 view biển (≤ 35 m) + 100 view ngẫu nhiên ⇒ 876 view, chụp OLD (:8282 =
  dot3 + tệp gốc ghi đè) / NEW (:8281) RTX 4060 tier 3, `--traffic off`; `ab_select` ≥ 2 % ⇒ 402 ảnh hưởng + 47 đối chứng.
- **Vòng 1** (mặt nạ "chỉ mặt đồng ý", công trường ≥ 50 %): mặt tiền SAU 106 / TRƯỚC 82 / hoà 214 (56,4 %, Wilson thấp 0,492 —
  chưa kết luận); theo nhóm: mặt nạ 76/53, cellsink 7/3, công trường 7/8 (pano_357 giàn giáo trước nhà thuốc), biển 16/18.
- **Vòng 2** (mặt nạ chỉ bỏ cung CHỐNG; công trường ≥ 67 % ⇒ 10 nhà): **mặt tiền 114 / 71 / hoà 217 — 61,6 %, Wilson thấp 0,544
  ⇒ improved; khối nhà 18 / 7 / 377 — 72 %, Wilson thấp 0,524 ⇒ improved**; overall 121/73. Theo nhóm (mặt tiền): mặt nạ 79/47,
  cellsink 8/5 (275 h090/h135 thắng), công trường 9/5, biển 18/14. Đối chứng 47 view: mặt tiền 2/1/44, khối nhà 47 hoà (đối chứng
  ít hơn 150 vì ab_select 2 % — nhiễu cây/xe — chỉ còn 47 view ≤ 0,2 %; tham chiếu null = calibration.md 0/440). strataOk.
  DeepSeek: $0,96 + $0,83 (deepseek-flash, thấp điểm 04–06 UTC).
- **Perf A/B cùng phiên** (tools/perf.mjs 5 góc, 2 lượt xen kẽ, min mỗi góc):
  - RTX 4060 tier 3 full: lệnh vẽ −0,50 % (6 nhà ô dựng tay bị gỡ), tam giác −0,01 %, hpReady TB 7.876 → 8.177 ms (lượt 1 NEW gai
    8.573 do pha fabric 1.886 ms; min 7.789 → 7.781), heap 540 → 442 MB.
  - Radeon 890M tier 1 lite: lệnh vẽ −0,31 %, tam giác −0,11 %, hpReady 7.092 → 6.698 ms, heap 490 → 482 MB.
  - Fabric (probe `__hp.world.fabric.stats`, RTX t3): tam giác ô chính 844.587 → 844.780 (+0,02 %), chi tiết 601.304 → 601.538
    (+0,04 %), heroTris 20.747 → 21.006; hero dựng 357 → 345 (+ 9 công trường; 25 hero không còn mặt nào sau mặt nạ ⇒ chỉ kiểu dựng),
    45 mặt phố bị mặt nạ bỏ. VRAM: không texture mới (0 thay đổi atlas/canvas ngoài nền ô biển).
- Cổng: node --check, waterbfs, check_assets (ASSETS_SHA 8b8e42c khớp), check_herokit 718/718, tests wave7_data + wave7_herokit
  16/16, tests/pages 24/24, diag full (RTX 4060 t3) + lite (890M t1) "TẤT CẢ THỰC THỂ OK — 0 lỗi JS", tour 27 ảnh 0 lỗi JS (đã xem:
  nhnn sát tường "KHOAN CẮT BÊ TÔNG", port/ubnd/dinhhk sát tường — có sẵn trên dot3, không do WP7-D).
- Sinh lại `gen_herokit` 2 lần md5 bằng nhau.
