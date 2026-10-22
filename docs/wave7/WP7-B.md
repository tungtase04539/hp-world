# WP7-B LEAN — màu tường + phong hoá (B1) và dãy nhà gộp (B2)

Bản gọn chủ dự án chọn: CHỈ B1 + B2 (không B3 lốm đốm, B4 tầng trên, B5 biển, B6 kiểu nhà, B7 trệt mở). Một tệp: `js/citygen.js`
(shader `makeMaterial`). Không đổi dữ liệu, hình học, số chương trình shader.

## Thay đổi

- Khối hằng số `COL_V7` (đầu `js/citygen.js`) giữ MỌI hằng số màu tường; `COL_V6` = bộ cũ W3-C/W5-B. `?fabv=6` chọn bộ cũ lúc
  BIÊN DỊCH (khoá chương trình `fabric_v5fy_` cũ; bản mới `fabric_v7b_`) — dùng để chụp A/B. Kiểm: 12 view `?fabv=6` so với dot3,
  phần khác chỉ là cây đung đưa + bóng cây (mặt nhà trùng).
- `?fabcol=khoá:giá,…` đè tạm khoá có sẵn trong `COL_V7` (số hữu hạn) — để hiệu chỉnh bằng `fb_probe` không sửa tệp.
- **B1 màu**
  - Nâng sắc độ tint tường THEO VÒNG MÀU, giữ độ chói, trước trần bão hoà: vàng/kem (r ≈ g > b) × `chromaYel` 1,5;
    đỏ/cam/gạch và xanh × `chromaRed` 0,9. Tường màu ảnh thật (fpWallK) nhận phần nâng × `chromaFp` (1; **đặt 0 nếu WP7-A A2 đã
    nâng sắc trong dữ liệu**, tránh nhân đôi).
  - Trần bão hoà tuyến tính: nhà ống/phố cũ/KTT/cơi 0,58 − 0,05·tuổi → 0,70 − 0,04·tuổi; kiểu khác 0,62 → 0,70; đỏ/cam hạ thêm
    `redCut` 0,15 (rủi ro W3-C cam/đỏ phủ cả mặt nhà). Trần chỉ áp TƯỜNG; mái/chi tiết giữ 0,62.
  - Kéo xám toàn tường `0,05 + 0,18·ag + 0,22·blot·ag` → `0,02 + 0,06·ag + 0,12·blot·ag`; tường màu ảnh thật chỉ `0,12·blot·ag`.
  - `wallGain` (tint × atlas TƯỜNG) 1,25 → 1,70 cho kind ≤ 3; mái/chi tiết giữ 1,25 (mái đã khớp vệ tinh).
- **B1 phong hoá**: vệt chảy mép sàn × 1,2; chân tường tối chỉ 0,9 m (bỏ +0,7·tuổi); `weather` có sàn 0,75 (tường không tối hơn
  sơn > 25 %).
- **B2 dãy gộp** (`wide`): bay lấy bảng màu ngẫu nhiên 75 % → 30 % (`widePal` 0,70); bay còn lại = màu tường CỦA NHÀ lệch ± 6 %
  độ sáng, ± 0,02 vòng màu (xoay quanh trục xám; cả tường màu ảnh thật).

## Đo (fb_probe, 100 view cố định `wave7/e_val/ids_fb100.json`, RTX 4060 tier 3, cùng phiên, `--traffic off`)

Dải mặt tiền `fb_probe` (hàng 68..278) + tách dải con: TRÊN chân trời (68..215 = mặt nhà) / DƯỚI (215..278 = trệt, biển, hàng hoá,
đường). red = tỉ lệ pixel đỏ-cam đậm (hue < 30° hoặc > 340°, S > 0,45, V > 0,3); hi = V > 0,92.

| Bản | S dải | V dải | S trên | V trên | S dưới | red trên | hi trên |
|---|---|---|---|---|---|---|---|
| THẬT | 0,171 | 0,456 | 0,160 | 0,488 | 0,197 | 0,026 | 0,041 |
| dot3 (OLD) | 0,134 (−21 %) | 0,383 (−16 %) | 0,148 | 0,382 | 0,133 | 0,035 | 0,008 |
| chỉ bỏ xám + trần (v7a) | 0,134 | 0,381 | — | — | — | — | — |
| wallGain 1,5 (s1) | 0,135 | 0,397 | 0,150 | 0,400 | 0,134 | — | — |
| sắc ×1,6 mọi màu (s2) | 0,148 | 0,386 | 0,168 | 0,386 | 0,140 | ↑ (vàng-cam) | — |
| **chốt COL_V7 (v7f)** | **0,143 (−16 %)** | **0,401 (−12 %)** | **0,160 (= thật)** | **0,404 (−17 %)** | 0,137 | 0,035 (= OLD) | 0,012 |

Ngăn tông (dải): xám 0,516 → 0,483 (thật 0,407), vàng 0,035 → 0,051 (0,073), kem 0,200 → 0,209 (0,191), trắng 0,062 → 0,068 (0,081).

**Kết luận:** mục tiêu ±5 % trên CẢ dải KHÔNG đạt bằng B1/B2:
- S dải hụt nằm ở dải DƯỚI (trệt/biển/hàng hoá: game 0,137 vs thật 0,197, −30 %) — việc của B5/B7/C1 (không thuộc bản gọn). Mặt nhà
  (dải trên) S đã bằng thật; đẩy thêm sắc tường sẽ quá bão hoà mặt nhà để bù chỗ khác.
- V hụt là ÁNH SÁNG: `wallGain` 1,25 → 1,8 chỉ đưa V dải trên 0,382 → 0,418 (thật 0,488). Phân bố V game thấp đều ở mọi phân vị
  (p50 0,353 vs 0,486; V > 0,5: 23 % vs 48 %) — mặt khuất nắng chỉ có đèn bán cầu, ảnh thật trời râm/HDR. Đòn bẩy là phơi sáng /
  đèn bán cầu (`js/daynight.js`, `main.js toneMappingExposure 0,92`) — đổi TOÀN cảnh, cần WP riêng + A/B.
- Không có dấu hiệu quá sáng: pixel V > 0,92 dải trên 1,2 % (thật 4,1 %). Đỏ/cam đậm không tăng (0,035).

## Bẫy

- Hệ số `1,25 × tint` ở công thức `col` áp cho MỌI kind (mái 4, chi tiết 5) — nâng `wallGain` chung làm sáng mái (lệch vệ tinh) ⇒
  tách theo kind.
- Trần bão hoà cũ cũng áp cho mái (kind > 3 → 0,62) — giữ nguyên cho mái.
- Thước "đỏ-cam" hue < 45° bắt cả vàng đất (vàng Hải Phòng, ~40°) ⇒ báo động giả; dùng < 30°.
- `python -I` bỏ qua `PYTHONIOENCODING` → dùng `python -X utf8 -I` khi in tiếng Việt ra ống dẫn; đường dẫn `--out` trên Windows
  phải dạng `C:/…` (dạng `/c/…` ghi sai chỗ).
- Đĩa C gần đầy (~1 GB trống, nhiều agent): shoot báo `ENOSPC` vài ảnh — chạy lại `--resume` sau khi xoá `*.tmp.png`.

## Hiệu năng (A/B cùng phiên, `tools/perf.mjs` 5 góc, OLD = dot3 1b821a8 :8241, NEW = w7b :8242, xen kẽ)

| GPU / tier | lượt | draw call (Σ 5 góc) | tam giác (Σ) | hpReady TB (trung vị) |
|---|---|---|---|---|
| RTX 4060, tier 3, full | 2 + 2 | 1.867 / 1.867 → 1.870 / 1.867 (+0,08 %) | 13,572 M → 13,570 M (−0,02 %) | 9,10 s → 9,23 s (+0,13 s) |
| Radeon 890M, tier 1, lite | 4 + 4 | 2.295 → 2.294 (−0,05 %) | 7,692 M → 7,688 M (−0,06 %) | 6,62 s (6,49) → 6,83 s (6,73) (+0,21 s; SD lượt ~0,6 s) |

Không thêm chương trình shader (1 chương trình fabric; `?fabv=6` chỉ đổi khoá). Cổng: `node --check` js/*.js, waterbfs, tests/pages
build_pages 24/24, diag full (RTX 4060 tier 3) + lite (890M tier 1) "TẤT CẢ THỰC THỂ OK — 0 lỗi JS", mobile OK 0 lỗi JS, tour 27 ảnh
0 lỗi JS, `shoot --gl1` 12 view 0 lỗi (WebGL1: mặt nhà đúng; vạch đường khác là nhánh GL1 của shader đường, có từ trước).
Ảnh REAL | OLD | NEW 12 view: `hp-world-work/wave7/b_work/tri12_a.jpg`, `tri12_b.jpg`; dữ liệu đo `b_work/fb_*.json`, `sub*.log`, `tune.log`.

## Tích hợp (w7int, 22/10/2026)

A2 của WP7-A đã nâng sắc tường ảnh trong dữ liệu ⇒ `COL_V7.chromaFp` 1 → 0 (với 1: mặt nhà S 0,177 vs thật 0,160, quá bão hoà;
với 0: 0,164). Số đo đầy đủ: KNOWLEDGE §8b "Màu tường COL_V7", §10; dữ liệu `hp-world-work/wave7/int_work/fb_int*.json`.

## Phần còn lại B3–B6 (đợt 7 rest, 22/10/2026 — nhánh `w7rb`; Opus)

Tệp: `js/citygen.js`, `js/buildings_data.js` (bảng chữ biển dùng chung), test mới `tests/wave7_signs.test.mjs`. `?w7r=<mặt nạ>` bật/tắt
từng gói lúc BIÊN DỊCH (1 B3, 2 B4, 4 B5, 8 B6; **mặc định 13 = B3 + B5 + B6, B4 TẮT** sau giám khảo; `?w7r=0` = dot3 848061d — 16 góc nhìn so với dot3 gốc chỉ khác cây lay).
`?fabb3=k:v` đè hằng số B3 khi đo. B7 (độ sâu bay trệt mở) KHÔNG làm — xem cuối mục.

### B3 lốm đốm — NGUỒN THẬT là làm tròn varying, không phải mip
- Truy pano_106 h090 (tường hông nhà 3 T cách 27 m nhiễu muối tiêu từng pixel): ẩn từng nhóm mesh / tắt bóng / shadowSide / normalBias
  — vẫn nhiễu; SwiftShader cũng nhiễu ⇒ do shader. `aFac`/`aFp` là SỐ NGUYÊN (u8) nhưng qua NỘI SUY phối cảnh tới fragment: 64 thành
  63,99998 ⇒ `floor(kf/64)` (cấp đường rc), `floor(z/16)` (tuổi/kiểu), `mod(z,8)` (chế độ biển), bộ trệt vân tay… LẬT từng pixel
  (vd tường hông lộ rc 1 ⇄ 0 = bộ XP ⇄ SD, có cửa sổ ⇄ trơn). RTX 4060 (và SwiftShader) dính, Radeon 890M gần như không ⇒ giải thích
  "RTX lốm đốm hơn 890M" của bản nền pano_full. Sửa: `vFacR = floor(vFac + 0,5)`, `vFpR = floor(vFp + 0,5)` một lần đầu khối (hàm `RND`).
- Đo muối tiêu (`hp-world-work/wave7/rest/work/spk.py`: tỉ lệ pixel lệch trung vị 3×3 > 20 mức trên dải mặt tiền, bỏ trời/cây):
  pano_106 h090 SwiftShader 6,51 % → 1,96 % (thật 1,27 %); views640 phần ghim dGPU (318 view): dot3 5,86 % → **3,32 %** (thật 3,32 %);
  phần iGPU (322) 3,72 % → 3,73 % (không đổi — đúng kỳ vọng). fb_probe dGPU: speckle 8,25 → 8,48 (thật 9,49; tỉ lệ 0,869 → 0,893),
  S 0,1335 → 0,1347, chroma 0,220 → 0,226 (đều nhích về thật).
- Giám khảo ghép cặp OLD (`?w7r=0`) → B3 (`?w7r=1`), dGPU 232 view ab_select: **mặt tiền 144 : 21 : 67 hoà (87 %, Wilson [0,81; 0,92])
  improved; khối nhà 93 : 15 (86 %) improved**. iGPU 141 view = null tái chụp: 0 : 1 / 140 hoà (sạch).
- Trần mip MGP: −3,5 / −2,75 trên 16 góc nhìn (890M): muối tiêu 3,87 / 3,85 %, speckle fb 7,89 / 7,90 — không khác ⇒ GIỮ −3,5 (không mờ
  thêm). Giải mã lớp alpha mềm khi xa + `latBias` (ô lưới/hoa sắt +1 mip): cũng không đổi số ⇒ để TẮT (knob `?fabb3`, không phát mã khi
  tắt). `signK` 0,7 (vết mẫu chữ biển ×0,7 = −0,5 mip): chữ nhỏ ('ĐIỆN NƯỚC', số ĐT) sắc hơn, không răng cưa thấy được ⇒ BẬT.
- Mip gamma: KHÔNG cần sửa — thử `hp-world-work/wave7/rest/work/mipgamma.mjs` (SRGB8_ALPHA8 2×2 đen/trắng → generateMipmap → đọc mip 1):
  Radeon 890M/ANGLE D3D11 ra 128 (trung bình TUYẾN TÍNH 0,5; lọc ngây thơ trong sRGB sẽ ra ~54) ⇒ atlas `SRGBColorSpace` đã có mip gamma-đúng.

### B4 tầng trên nhà ảnh — làm, đo, TẮT mặc định (bit 2 vẫn có)
- Nhà có bộ tầng trên vân tay (fpU > 0): mô-đun CHÍNH mọi tầng/mọi bay (trước: 20 % ô lấy mô-đun phụ); cả mặt nhà lớn.
- v1: FU1 'nhôm kính' bỏ U_TILE + U_AC ⇒ 2/3 nhà FU1 thành hoa sắt trắng U_SLIDE0 MỌI tầng (pano_371 h180, 378 h000: kính lớn → lưới
  hoa sắt cả mặt). v2: FU1 = SLIDE0, TILE, SLIDE1, TILE (chỉ bỏ U_AC).
- Giám khảo (293 view, B3+B5+B6 → +B4, k = 2): v1 mặt tiền 11 : 12 : 240, khối nhà 5 : 9; v2 8 : 11 : 244, khối nhà 5 : 10 — không
  'regressed' theo luật nhưng điểm ước < 50 % cả hai bản, cả hai thành phần ⇒ KHÔNG nhận. Lùi tầng mái theo ghi chú: RBF1 không mang
  ghi chú ⇒ không làm (cần WP7-A đưa cờ ghi chú vào dữ liệu trước).

### B5 biển
- Chữ dải biển theo MÔ-ĐUN trệt đang vẽ (`SIGN_WORD_BY_MOD`, js/buildings_data.js) khi không có ngành ảnh: chữ ăn uống chỉ trên G_SHOP2/
  G_OPEN0/G_FOOD, 'NHÀ NGHỈ' không bao giờ ở dải trệt, G_STORE1 (ngân hàng/phòng khám) = dải màu không chữ; chọn theo hạt giống nhà
  (bay-nhà của dãy gộp) ⇒ 1 nhà 1 chữ. Ngành ảnh (FG_WORD, gsub) vẫn thắng. FG1/FG2 ('shop_open') thay G_OPEN0 (quán) → G_SHOP0.
  Shader dùng BẢNG TRA (mảng const MWB/MWC/WL theo chỉ số ô; GL1 hàm if) — bản đầu viết chuỗi `if` + `?:` lồng làm pha 'shaders' 890M
  216 → 420 ms.
- Test `tests/wave7_signs.test.mjs` (5 ca): mâu thuẫn chữ ↔ bộ trệt trên MỌI bộ G*/GH/FG* = 0; dải biển 0,9 m ≤ min(1,2; 0,3·3,9).
- Bảng lớn: hash phố buôn bán 30 % → 10 %; bảng thống kê chỉ tầng 1 (tầng 2 chỉ khi ảnh nói phủ 2 tầng). Nhà mang bit bảng lớn
  2.840 → 1.211. Màu nền biển theo ảnh: đã có từ W4-A (fpBg) — lớp phủ SHOP_SIGNS là WP7-D.

- Giám khảo (B3+B6 → +B5, 293 view): mặt tiền 14 : 12 : 237, khối nhà 2 : 2 — trung tính, đúng kỳ vọng: đề v3-ab chấm biển theo
  loại/cỡ/màu/chỗ, KHÔNG theo chữ ⇒ phần sửa chữ sai ngành vô hình với giám khảo; bảng lớn bớt không bị chê. Nhận vì sửa đúng
  nghĩa (test S1–S5) và không thụt.

### B6 chặn kiểu dựng trái ảnh (`renderStyles`, chỉ số `__hp.world.fabric.stats.facade.b6`)
- Rào công trường từ mô tả v1 (FEF.CONS) KHÔNG dựng lại khi vân tay đọc nhà ĐỨNG (`fpStanding`: phố cũ/Pháp/tân cổ điển/biệt thự/
  chung cư/công sở/kính hoặc tuổi cũ/rất cũ) — pano_266 h270 khối Pháp hết rào 'ĐANG THI CÔNG'; nhà ống mới/vừa sau rào (pano_106 h090,
  đang đổ khung thật) giữ. 11 nhà bỏ rào; còn 21 nhà CONS trên vân tay ≠ construction (đều là nhà ống mới/vừa + FEF.CONS — có chủ ý).
- Kiểu hero trên nhà ảnh (`fpGuardRS`): nhà ống → không kính/tháp/khách sạn (≤ 6 T thành MODERN); phố cũ/Pháp → chỉ COL/NEO.
  Kính/tháp/khách sạn trên nhà ảnh ống/phố cũ/Pháp **28 → 0** (26 lần chặn hero + luật W4 'bằng chứng FEF khách sạn' không trả kính về
  nhà vân tay ống/phố cũ/Pháp).
- Hero trường/công sở trên dãy ảnh đọc là nhà ống/phố cũ có trệt buôn bán/ở (`fpShopTube`) ⇒ bỏ hero (32 nhà). pano_429 h090 'TRƯỜNG'
  xanh là LANDMARK world.js (lm_*), không phải herokit — ngoài phạm vi B6.
- Giám khảo (B3 → B3+B6, 293 view = ab_select B4–B6 + 30 đối chứng): mặt tiền 11 : 5, khối nhà 10 : 3, tổng thể 19 : 4 (83 %, Wilson
  [0,63; 0,93] improved). Thắng rõ: pano_125 h315, 511 h315, 488 h090, 512 h180 (hết rào/lưới công trường trên nhà đứng). Thua: 466 h180
  khối nhà −2 (nhà ảnh đọc 'phố cũ cửa chớp' nhưng thật là toà kính — đọc ảnh sai, chặn đúng luật).

### Gộp B4–B6 và đối chứng
- B3 → B3+B4+B5+B6 (v1) 293 view: mặt tiền 29 : 24 (iGPU 21 : 7 improved, dGPU 8 : 17); với B4 v2: 23 : 20. Tách bằng chụp tích luỹ
  cho thấy B6 kéo lên, B5 trung tính, B4 kéo xuống ⇒ bản cuối B3 + B5 + B6.
- Đối chứng (khung không đổi): 30 view × 5 lượt — mặt tiền/khối nhà gần như 0 non-tie (1 : 1 ở 1 lượt). Null tái chụp iGPU (B3 vô
  hiệu trên 890M) 141 view: 0 : 1. Tổng DeepSeek: $3,63 (deepseek-flash, ds_pano_ab, 9 lượt, toàn bộ giờ thấp điểm qua ds_offpeak).
- Biểu đồ kiểu dựng (`stats.facade.rs`, TUBE,OLD,KTT,GLASS,VILLA,SHED,CIVIC,COL,NEO,CONS,MODERN,TOWER,TEN,HOTEL): dot3
  28578,5821,164,56,172,260,93,1494,45,228,993,2,19,4 → 28602,5845,166,30,172,260,91,1499,45,218,978,2,19,2.

### Hiệu năng (A/B cùng phiên, cùng máy chủ :8471, OLD = `HPW_QA_EXTRA=&w7r=0`, `tools/perf.mjs` 5 góc)
| GPU / tier | lượt | draw call Σ5 | tam giác Σ5 | hpReady |
|---|---|---|---|---|
| RTX 4060, tier 3, full | 2 + 2 | 1.844 / 1.819 → 1.818 / 1.819 (−0,7 %) | 12,84 / 12,83 M → 12,83 / 12,84 M (±0) | 10,69 / 10,05 s → 9,72 / 10,00 s |
| Radeon 890M, tier 1, lite | 6 + 6 (2 phiên) | TB 2.260 → 2.256 (−0,2 %) | 7,357 → 7,355 M (−0,03 %) | trung vị 9,69 → 9,06 s (máy bận, SD ~1,4 s) |
Tam giác fabric (`stats.tris` + `detTris`) 1.445.891 → 1.444.181 (bỏ rào/lưới công trường). Không thêm chương trình shader (khoá
`fabric_v7b_<size>_r<mặt nạ>_…`); pha 'shaders' 890M sau khi đổi sang bảng tra: 471–569 ms vs OLD 233–700 ms cùng phiên (nhiễu).
Cổng: `node --check` js/*.js, waterbfs 5/5, check_assets ĐỦ, check_herokit 708/708, tests wave7_data + wave7_signs 15/15, build_pages
24/24, diag full (RTX 4060 t3) + lite (890M t1) "TẤT CẢ THỰC THỂ OK — 0 lỗi JS", mobile OK, tour 27 ảnh 0 lỗi JS (đã xem), WebGL1
(`shoot --gl1` 16 góc) 0 lỗi, chữ biển trùng GL2.

### B7 (độ sâu bay trệt mở) — KHÔNG làm
Ô trệt mở (G_OPEN*, G_SHOP*) của atlas đã vẽ nội thất có hàng hoá/bàn ghế; hộp nội thất giải tích "không đọc texture" của kế hoạch sẽ
XOÁ nội dung đó (tường/sàn tối trơn), còn parallax ảnh nội thất cần thêm 1 lần đọc texture + hình chữ nhật lỗ cửa theo từng ô (atlas
là việc WP7-C, đang đổi song song). Thời gian khoá GPU trong phiên bị tranh mạnh (5 tác tử) ⇒ dồn cho đo B3–B6; B7 để đợt sau.
