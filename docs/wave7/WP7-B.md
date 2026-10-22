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
