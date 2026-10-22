# WP7-C — Atlas mặt tiền: trệt mở có chiều sâu, khử lốm đốm, mô-đun phố cũ/thuộc địa, độ chói tường (đợt 7, phần còn lại)

Tệp: `js/facade_atlas.js`, `tests/wave7_atlas.test.mjs` (+ `docs/wave7/WP7-C.md`). `js/facade_atlas_worker.js` KHÔNG đổi (xem "Mip" bên dưới). Atlas vẫn
8 × 14 ô (`ATLAS_ROWS` giữ 14), 112/112 ô (ô trống cuối = `U_ARCH_LOUV`). Không ảnh thật: toàn bộ vẽ thủ tục.

## C1 — Tầng trệt MỞ (L5): THỬ 3 bản, giám khảo cặp BÁC cả 2 bản đo → GIỮ nội thất dot3

Đã làm và đo (frames `hp-world-work/wave7/rest/c_work/game_new_v2`, `_v3`; mã bản v3 `c_work/facade_atlas_v3fix.js`):
- `deepBay`: khoang tối SÂU phối cảnh 1 điểm tụ (tường hậu u .22–.78 / v .2–.8 của lỗ cửa; mỗi pixel thuộc mặt có độ sâu chuẩn hoá
  nhỏ nhất: sàn/trần/2 tường bên/tường hậu), sàn sáng dần ra cửa, kệ tường hậu; `frontGoods` hàng chồng ở mép cửa;
  G_GLASS → mặt kính quán cà phê tối; G_SHUT1 cửa cuốn sơn kéo lên 2/3. Áp cho 12 ô cửa hàng mở.
- v1 (texel V ≈ 0,14): mặt khuất nắng ra "lỗ đen" (pano_532 h180). v2 (sáng hơn, ấm ×1,14): **facades 44 thắng : 66 thua**
  (443 view, 75 % hoà, winRate 40 %, CI [0,31; 0,49] → *regressed*). Lý do giám khảo: "colourful pixel patchwork", "mottled
  orange untextured patch", "brightly lit open shop" so với ảnh thật là cửa cuốn đóng. v3 (tối hơn, kệ tường hậu đơn sắc,
  hàng = 2/3 thùng các-tông): **34 : 76** (winRate 31 %) — "blank dark wall", "empty with plain cardboard boxes", trong khi bản
  dot3 "fills the shopfronts with the dense colourful merchandise seen in REAL".
- Kết luận đo được: ở cỡ khung pano (trệt chiếm ~60–150 px), giám khảo ƯA hàng hoá màu SÁNG nhìn thấy được hơn chiều sâu tối;
  khoang tối vẽ sẵn trong texture bị chiếu sáng như mặt phẳng (nắng chiếu thẳng vào "trong nhà") nên không đọc ra chiều sâu.
  Chiều sâu thật cần B7 (hộp tia trong shader, ánh sáng nội thất riêng) — không làm được bằng atlas.
- **BẪY (đã dính, có test):** chú thích `// …` viết NỐI vào cuối dòng lệnh nuốt `shutterCoil(); signBand();` của G_SHUT1 ⇒ mất
  dải biển ở mọi bay G_SHUT1 (pano_159/164/094/097: "fascia blank") — một phần thua ở v2/v3 là do lỗi này.
  `tests/wave7_atlas.test.mjs` nay kiểm mọi mô-đun SIGN_EXT có dải M_SIGN.
- Bản giao: nội thất 12 ô cửa hàng = **dot3** (chỉ đổi theo nền tường C4); G_SHUT0/G_SHUT1 dùng `ribShutter` (C2).
  fb_probe v2 (trước khi bỏ): dải dưới S 0,138 → 0,142 (thật 0,194) nhờ nội thất ấm; v3 0,136 (đơn sắc) — sắc độ dải trệt đến từ
  HÀNG MÀU, nên hướng tiếp theo là hàng hoá màu + B7, không phải nền tối.
- **Hợp đồng B7** giữ: `export OPEN_BOX` = {mô-đun: [x0, y0, x1, y1] lỗ cửa mở (m, bay 4 m × trệt 3,9 m)}, `OPEN_GROUND` (11 ô:
  G_SHOP0-2, G_OPEN0-2, G_FOOD, G_MOTO, G_HARD, G_GATE, G_SHUT1 khe chân y ≤ 0,6) — theo nội thất dot3 đang giao.
- `ribShutter`: cửa cuốn gân chu kỳ 7 cm biên độ ±10 % (bản cũ vạch tối 0,65 mỗi 7,5 cm → moiré), vệt bụi dọc theo cột, thanh
  đáy, 2 tay nắm, ray dẫn; `shutterCoil` hộp cuốn có gân. G_SHUT0 thép mạ, G_SHUT1 sơn xanh lục hé chân như dot3.

## C2 — Khử lốm đốm (L8, G23)

Mẫu lặp chu kỳ < ~8 px (≤ 0,13 m ở 64 px/m) vỡ thành hạt khi mip/anisotropic ở 20–60 m. Đổi: song cửa (grille) 0,13 → 0,2 m nét
0,026; thoi 0,26 → 0,42 m; vòng hoa sắt nét 0,018 → 0,022; lan can 0,12 → 0,14 m nét 0,026; chuồng cọp U_CAGE 0,11 → 0,2,
D_CAGE 0,12 → 0,2, U_TEN 0,12 → 0,22; lưới U_NET 0,14 → 0,28 (nhạt hơn); nan chớp `louvre` 0,07 → 0,085 m bóng 0,66 → 0,8;
U_SHUT0/U_SHUT1/U_VILLA nan 0,075 → 0,09. Đo Laplacian TB toàn ô (`c_work/atlas_view.py`, lapAll): U_CAGE 0,115 → 0,090, U_TEN
0,106 → 0,086, U_SLIDE0 0,090 → 0,079, U_KTT0 0,098 → 0,086, G_SHUT0 0,188 → 0,087, G_SHUT1 0,120 → 0,070, D_CAGE 0,145 → 0,120,
D_RAIL 0,194 → 0,175, P_BALU 0,069 → 0,043, P_COL 0,079 → 0,056.
Chữ biển: `textMask` vẽ ở 2× + `strokeText` (nét +~30 %: lineWidth 0,045·cỡ chữ), trả **bảng tổng tích luỹ** (Float32, `.w/.h`);
`blitText` lấy **độ phủ trung bình trên vết pixel đích** (hộp) ≥ 0,4 thay vì điểm gần nhất (răng cưa/đứt nét ở 256 px/ô).
"Biến thể sơn trơn" của ô lưới/hoa gió: không làm (không còn chỗ trong atlas; mô-đun trơn đã có S_PLAIN*).

## C3 — Mô-đun tầng trên phố cũ/thuộc địa (L10)

Histogram SỬ DỤNG mô-đun tầng trên đo TRONG GAME (`c_work/usage.mjs`: đọc aFac/aFp mọi quad tường fabric với `?fabfree=0`, kỳ
vọng chọn theo SETS như shader; Radeon 890M tier 3): ít nhất U_CURT0 0,01 %, U_CURT1 0,01 %, U_HOTEL 0,01 % (giữ: bộ hero
khách sạn), U_NEO 0,02 % (giữ: bộ tân cổ điển), U_KTT1 0,02 %. Bảng đổi tên (thống nhất với WP7-B):

| Chỉ số | Tên cũ (bí danh → ô) | Tên MỚI | Nội dung |
|---|---|---|---|
| 13 | U_KTT1 → U_KTT0 | `U_LOUV_RAIL` | nhà ống phố cũ: cửa đi 4 cánh (trên nan chớp, dưới pa-nô), 2 cánh mở thấy rèm, ô thoáng, ban công lan can SƠN màu (lục/đỏ/lam/trắng) + chậu cây |
| 14 | U_CURT0 → U_CURT2 | `U_FRENCH` | porte-fenêtre cao giữa bay: khung vữa + gờ đầu cửa, 2 cánh kính đố ngang, chớp lật MỞ áp tường, lan can Juliet, trụ áp 2 mép |
| 15 | U_CURT1 → U_CURT3 | `U_LOUV_TUBE` | nhà ống cũ: cửa sổ rộng 4 cánh chớp gỗ (2 ngoài đóng, 2 giữa mở thấy kính), song sắt thưa 0,2 m, ô văng |
| 111 | (ô trống) | `U_ARCH_LOUV` | 2 cửa sổ VÒM cao, chớp gỗ đóng phần chữ nhật, ô quạt kính đố toả tia, đá đỉnh vòm, gờ đầu tầng |

Bí danh đặt CUỐI `buildFacadeAtlas` (`MOD.U_KTT1 = MOD.U_KTT0` …) → SETS hiện tại của citygen chạy nguyên (U2/U12 thay KTT1 bằng
KTT0, U3 thay CURT0/1 bằng CURT2/3 — 0,03 % ô tầng trên). 4 ô mới CHƯA được bộ nào chọn: WP7-B (B6 "kiểu ảnh colonial/neo luôn
lấy bộ tầng trên thuộc địa"; B4) thêm tên mới vào SETS. `MODS` (chỉ số → tên) có tên MỚI; `MOD` (tên → chỉ số) có cả bí danh.
OCH_L/pilaster/louvre/SHUT_C chuyển lên đầu hàm (ô ở chỉ số 13–15 dùng chúng; const khai báo sau ô = lỗi TDZ).
Viết ô: Opus spec từng ô (tỉ lệ, bảng màu, thứ tự lớp: `hp-world-work/wave7/rest/c_work/ds_cells/*.md`) → DeepSeek F1
(`ds_min.chat`, 1 ô/lần, flash, $0,024; tự chờ giờ thấp điểm) ∥ bản Opus cùng spec. So tờ ô: 3/4 bản DeepSeek tương đương (theo
đúng spec), U_LOUV_RAIL bản DeepSeek vẽ "vòng hoa lan can" thành chấm tròn rời + lan can trắng lệch spec → giữ bản Opus cả 4 ô.
Độ chói tường 4 ô mới 0,859–0,879; lapAll 0,059–0,088 (ngang ô thuộc địa cũ).

## C4 — Độ chói vùng tường (L1)

Đo: TB luma sRGB/255 của pixel mặt nạ 255 trong từng ô (2048 px). Nền `WALL` GIỮ 226: bản 232 (nâng mọi tường +2,6 %) làm
fb_probe medianS lệch XA thật −0,0008 (z −3,3, qua tone-map ACES khử bão hoà vùng sáng) → bỏ, chỉ sửa riêng ô dưới ngưỡng:

| Ô | độ chói tường dot3 | WP7-C | cách |
|---|---|---|---|
| U_SHED | 0,805 | 0,875 | gradient 222/200 → 236/220, gân tối 170 → 196 |
| U_HOTEL | 0,828 | 0,864 | STONE_D 196 → 220 (dải spandrel) |
| S_EXP0 | 0,827 | 0,855 | nền ố WALL(0,95) → WALL(0,3), vệt ố riêng 0,16–0,34 → 0,1–0,22 (vẫn 9 vệt) |
| P_PLAIN | 0,840 | 0,871 | WALL(0,4) → WALL(0,3), vệt bẩn 0,85 → 0,92 |
| P_BALU | 0,779 | 0,858 | WALL(0,35→0,3), khe con tiện 0,62 → 0,86 |
| P_COL | 0,816 | 0,860 | WALL(0,6) → WALL(0,3), khe con tiện 0,6 → 0,82 |

Mọi ô U_/S_/P_ còn lại đã ≥ 0,859 (min mới 0,855 S_EXP0). `tests/wave7_atlas.test.mjs` khoá ngưỡng 0,85 (ở 512 px).

## Mip

Plan nói "mip chain gamma-correct box filter in the worker": KHÔNG làm ở gói này — atlas là `SRGBColorSpace` + `generateMipmaps`
(GPU, `citygen.js atlasTexture`), WebGL2/ANGLE lọc mip của texture SRGB8_ALPHA8 trong không gian tuyến tính; dùng chuỗi mip của
worker cần đổi `citygen.js` (của WP7-B) để nhận `tex.mipmaps`. Ghi lại cho tích hợp nếu đo thấy cần.

## Số đo

Khung: 640 view `wave7/measure/views640.json` (đợt 7, `ids_sample640`), 1280×634, `--traffic off`, mỗi view trên GPU ghim
(`audit/pano_gpu_pin_v1.json`, RTX 4060 tier 3 / Radeon 890M); OLD = dot3 848061d (`c_work/base`, :8331), NEW = w7rc (:8332).
Thư mục: `hp-world-work/wave7/rest/c_work/` (game_old, game_new = v5 giao, game_new_v1..v4, ab_C/ab_C3/ab_C4, fb_*.json, sel_*.json,
prereg_C.md5 = md5 tập view + atlas mỗi lượt chấm).

**Giám khảo cặp** (`ds_pano_ab`, v3-ab, k = 2 đảo thứ tự, seed 7; affected = `ab_select` diff > 2 % mặt nạ toà nhà; đối chứng
ngẫu nhiên chỉ có 5–6 view ≤ 0,2 % vì đổi nền tường chạm gần mọi khung → tham chiếu null = hiệu chuẩn 440 lời gọi khung trùng):

| Bản | affected | facades A : B : hoà | winRate [Wilson 95 %] | buildings | quyết định | $ |
|---|---|---|---|---|---|---|
| v2 (khoang sâu sáng ấm + lỗi mất biển G_SHUT1) | 443 | 44 : 66 : 333 | 40 % [31, 49] | 0 non-tie | **regressed** | 0,93 |
| v3 (khoang tối đơn sắc + lỗi mất biển) | 440 | 34 : 76 : 330 | 31 % [23, 40] | 2 : 2 | **regressed** | 0,83 |
| v4 (nội thất dot3; C2 + C3 + C4 nền 232) | 349 | 2 : 3 : 344 | 40 % [12, 77] | 3 : 1 | inconclusive (98,6 % hoà) — KHÔNG regressed | 0,58 |

v5 (giao) = v4 với nền tường về 226 + 4 ô C4 sửa riêng: khác v4 chỉ ở độ sáng tường/ố (giám khảo mù màu toàn cục — hiệu chuẩn
§2) ⇒ cổng màu là fb_probe. Kỳ vọng đúng với gói khử nhiễu/độ sáng: hoà; không có cải thiện cấu trúc đo được.

**fb_probe** (640 view, cặp với OLD; thật S 0,171, V 0,445, chroma 0,325):

| Bản | ΔmedianS (z) | ΔmedianV (z) | ΔchromaShare (z) | Δspeckle (z) | dải dưới S (dot3 0,138; thật 0,194) |
|---|---|---|---|---|---|
| v1 | −0,0026 (−8,8) | +0,0035 (+5,5) | −0,0080 (−9,6) | +0,094 (+7,9) | 0,133 |
| v2 | +0,0015 (+4,6) | +0,0043 (+6,7) | +0,0046 (+5,6) | +0,063 (+4,2) | 0,142 |
| v3 | −0,0010 (−3,4) | +0,0024 (+3,4) | −0,0067 (−8,6) | +0,096 (+6,2) | 0,136 |
| v4 | −0,0008 (−3,3) | +0,0045 (+15,8) | −0,0002 (−0,6) | +0,122 (+16,1) | 0,137 |
| **v5 (giao)** | −0,0002 (−1,0) | **+0,0014 (+5,6)** | +0,0006 (+1,6) | **+0,022 (+2,7)** | 0,137 |

v5: không chỉ số nào lệch XA thật > 2 SE (rào cấu trúc calibration.md); V và speckle về phía thật (nhỏ: +0,35 % V).

**Thời gian vẽ atlas** (node, 2048², không chữ; 4 cặp xen kẽ × 7 lần): median dot3 109–116 ms / v5 109–120 ms, min 90–100 / 86–103 —
ngang nhau trong nhiễu máy chia sẻ (bản deepBay v2 từng +15 % vì vn()/pow mỗi pixel — đã bỏ). Chữ biển 2× + SAT chỉ chạy trong trình
duyệt (OffscreenCanvas trong worker) — gộp trong hpReady của perf A/B.

**Perf A/B cùng phiên** (`tools/perf.mjs` 5 góc, OLD :8331 dot3 848061d vs NEW :8332 w7rc, thứ tự xen kẽ; `c_work/perf/`, `perfsum.py`;
máy chia sẻ với 3–4 agent khác chụp ảnh):

| GPU / tier | lượt | draw call Σ5 góc | tam giác Σ | hpReady TB (trung vị) | p95 TB |
|---|---|---|---|---|---|
| RTX 4060, tier 3, full | 5 + 5 | 1.876 → 1.855 (−1,1 %; hai mức 1.816–1.921 mỗi bên = góc nạp chi tiết khác nhau giữa lượt, không theo bản) | 13,47 M → 13,24 M (−1,7 %, cùng lý do) | 7,81 s → 7,92 s (+0,12 s; trung vị +0,01 s) | 20,2 → 19,9 ms |
| Radeon 890M, tier 1, lite | 3 + 3 | 2.256 → 2.255 (−0,03 %) | 7,355 M → 7,356 M (+0,02 %) | 7,07 s → 6,83 s (−0,24 s) | 20,2 → 19,2 ms |

VRAM không đổi (atlas cùng 2048×3584 / LITE 1024×1792, cùng định dạng, cùng mip GPU). Không thêm chương trình shader, không đổi hình học.

## Cổng

`node --check` mọi `js/`, `tools/waterbfs.mjs` (Vịnh Lan Hạ tới được), `tools/check_assets.mjs` (8b8e42c khớp), `tools/check_herokit.mjs`
708/708, `tests/pages/build_pages.test.mjs` 24/24, `tests/wave7_data.test.mjs` 10/10, `tests/wave7_atlas.test.mjs` 4/4; dưới gpulock:
diag full (RTX 4060 tier 3) + lite (890M tier 1) "TẤT CẢ THỰC THỂ OK — 0 lỗi JS", tour 27 ảnh "NO JS ERRORS" (đã xem tờ ảnh: không
khác thường; góc nhnn vẫn sát tường quảng cáo — việc treo của gói khác), mobile OK 0 lỗi JS (tier 2).

## DeepSeek

$2,37 tổng: ô C3 F1 $0,024 (ds_min, 4 lời gọi); giám khảo cặp v2 $0,93, v3 $0,83, v4 $0,58 (đều qua `ds_offpeak run`, giờ thấp điểm).
Không tạo worktree ứng viên (ds_min không dùng bản sao).

## Việc mở cho tích hợp

- WP7-B: thêm `U_ARCH_LOUV`/`U_FRENCH`/`U_LOUV_TUBE`/`U_LOUV_RAIL` vào SETS (B6 bộ thuộc địa; B4 nhà ống phố cũ) rồi giám khảo cặp
  trên view có tầng trên kiểu Pháp/phố cũ — gói này KHÔNG đo được hiệu ứng C3 vì chưa bộ nào chọn ô mới.
- B7 hộp nội thất: dùng `OPEN_BOX`. Bài học C1: nội thất phải TỐI theo chiều sâu nhưng hàng hoá ở mép cửa phải SÁNG/màu (giám khảo
  thưởng hàng màu nhìn thấy), và ánh sáng nội thất tách khỏi nắng mặt tiền.
- Mip gamma-correct trong worker: chưa làm (cần `citygen.js`).
