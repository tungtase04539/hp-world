# WP7-E — Bộ đo PAIRED cho mặt tiền / toà nhà (sóng 7)

Mục tiêu: đo chênh lệch BEFORE → AFTER của sóng 7 bằng **so sánh cặp trong cùng một lời gọi**, thay vì
giám khảo tuyệt đối `ds_pano_compare` (nhiễu theo view SD ≈ 5 điểm — mức lợi +1..2 điểm của sóng 7 không
thấy được trên từng view). Cùng một ảnh REAL, hai khung game (trước / sau) đặt cạnh nhau theo thứ tự
ngẫu nhiên có seed; model chỉ nói khung nào gần REAL hơn theo từng thành phần. Công cụ tự giải mã thứ tự
rồi mới quyết định. Kèm hai bộ dò MIỄN PHÍ (không gọi DeepSeek): `ab_select` chọn view bị ảnh hưởng và
`fb_probe` đo màu / nhiễu hạt mặt tiền.

## Các tệp và cách dùng

| Tệp | Việc |
|---|---|
| `tools/qa/make_triptych.py` | dựng ảnh `REAL \| IMAGE X \| IMAGE Y` (2896×498) + khoá thứ tự `_key.json` + manifest; `degrade` để hiệu chuẩn |
| `tools/ai/ds_pano_ab.mjs` | chạy giám khảo cặp DeepSeek (resumable, 48 song song), `summary` giải mã khoá và quyết định |
| `tools/ai/pano_ab_prompt.md` | đề `v3-ab` (định nghĩa thành phần v3 nguyên văn, cho phép và KHUYẾN KHÍCH "same") |
| `tools/qa/ab_select.mjs` | chọn view có khung game đổi > ngưỡng trong mask toà nhà + mẫu đối chứng ngẫu nhiên có seed |
| `tools/qa/fb_probe.py` | dải mặt tiền: medianS/medianV/chromaShare, speckle, histogram tông tường — game so với thật |
| `tests/ai/ds_pano_ab.test.mjs` | kiểm thử offline (chat giả, ảnh nhỏ tạo bằng `python -I -c`) |

### 1. Dựng triptych

```bash
python -I tools/qa/make_triptych.py build --before DIR --after DIR --out OUT/trip \
       [--real DIR] [--seed 7] [--samples 2] [--force] (all | <id …> | ids.json)
```

- REAL cắt đúng FOV như `pano_pair.make_pair`; hai khung game thu về 960×476; UI che xám `(128,128,128)`
  trên CẢ BA khung.
- Thứ tự: `b = sha256(f"{seed}:{id}").digest()[0]`; mẫu 1 đặt AFTER vào X nếu `b & 1 == 1`, ngược lại
  BEFORE vào X; mẫu lẻ giống mẫu 1, mẫu chẵn đảo lại. Thứ tự CHỈ ghi trong `_key.json` — không có trong
  đề, tên tệp hay manifest.
- Resume theo `_key.json` cùng seed; tăng `--samples` chỉ dựng mẫu thiếu. Seed khác mà không `--force`
  → lỗi (chữ `seed`), thoát mã 2, không đổi gì. `--force` dựng lại và ghi khoá theo seed mới.
- `degrade --desat 0.35 [--flatten]`: giảm bão hoà pixel tường (S ← S·(1−0,35)), giữ nguyên cây/trời.
  `--flatten` phủ thêm lọc trung vị 7×7 lên vùng tường ở hàng 25–75 % — **chỉ là proxy thô** cho "xoá dải
  biển", không phải xoá biển thật.

### 2. Chạy giám khảo cặp

```bash
node tools/ai/ds_pano_ab.mjs run --before DIR --after DIR --out OUT [--real DIR] [all | <id …> | ids.json] \
     [--samples 2] [--seed 7] [--concurrency 48] [--scale 1.75] [--no-thinking] [--limit N] [--force] [--tag ab]
node tools/ai/ds_pano_ab.mjs summary --out OUT [--min-win 0.55] [--stratum-min 0.45] [--min-stratum-nonties 20]
```

- `run` dựng triptych một lần, tách 3 khung (×1,75 → 1680×833), gọi `ds_min.chat()` với đề `v3-ab`
  (không bao giờ truyền `model`), thử tối đa 3 lần/unit. Call file `<out>/calls/<id>_s<s>.json` chỉ chứa
  verdict THEO VỊ TRÍ X/Y; thứ tự thật nằm trong `_key.json`.
- Resume: unit có call file cùng `cfg = "<hash đề>|s<scale>|t<0|1>|seed<seed>"` thì bỏ qua; `--force` làm
  lại; `--limit N` cắt hàng đợi sau khi trừ cache. Stub test: `HPW_AB_CHAT_STUB=<tệp .mjs>` → cfg thêm
  `|stub`.
- Mỗi lượt ghi `_run.json`, `_failed.json`, `_cost.jsonl`; cuối lượt tự gọi `summarizeAb`.
- `summary` đọc `_ids.json` + `trip/_key.json` + `calls/*.json`; chỉ dùng call file đúng `cfg` của lượt
  gần nhất (còn lại tính `staleCalls`). View thiếu mẫu → `incomplete`; > nửa số mẫu nói
  `realUsable: false` → `excludedUnusable`. Ghi `_ab_views.json`, `_ab_views.csv`, `_ab_summary.json`.

### 3. Quy tắc quyết định (mặc định)

Với mỗi **set** (mặc định `affected`; view từ `ab_select` có thêm `control`) và mỗi thành phần
(`facades`, `buildings`, `layout`, `overall`; ưu tiên `facades`, `buildings`):

- `winRate = after / nonTies` (chỉ tính view có verdict after/before, bỏ tie).
- **improved** khi `winRate ≥ 55 %` VÀ cận dưới Wilson 95 % `> 0,5`.
- **regressed** khi `before / nonTies ≥ 55 %` VÀ cận trên Wilson 95 % `< 0,5`.
- **inconclusive** còn lại (kể cả khi không có non-tie).

`accepted` = (ít nhất một thành phần ưu tiên của `affected` là improved) VÀ (không thành phần ưu tiên nào
regressed) VÀ `controlsOk !== false` VÀ `strataOk`.

- `controlsOk`: nếu không có set `control` → `null`; ngược lại với MỌI thành phần ưu tiên, CI Wilson 95 %
  phải chứa 0,5 (hoặc không có non-tie). Kèm `controlDev = |winRate − 0,5|`. (Quy tắc "50 ± 5 %" theo
  điểm bị nhiễu dưới ~400 non-tie nên thay bằng CI.)
- `strataFails`: trong set `affected`, mọi (khoá, giá trị, thành phần ưu tiên) có `nonTies ≥ 20` và
  `winRate < 45 %`. `strataOk = strataFails.length === 0`.

### 4. Chọn view và dò miễn phí

```bash
node tools/qa/ab_select.mjs --base DIR --after DIR --out ids.json [--threshold 0.02] [--cap 600] \
     [--controls 150] [--control-max 0.002] [--seed 7] [--mask DIR] [--strata strata.json] \
     [--stratify district] [--exclude ids.json] [all | <id …> | ids.json]
python -I tools/qa/fb_probe.py --pairs DIR [all | <id …> | ids.json] [--sample N] [--seed 7] [--out report.json] [--per-view]
```

- `ab_select`: `diff` = trung bình `(|ΔR|+|ΔG|+|ΔB|)/3/255` trên mask. Có `--mask DIR/<id>.png` → pixel xám
  ≥ 128; không có → các hàng `y < horizon + 0,15·H` (horizon = `H/2 − (H/2)/tan 30°·tan 0,02`, pitch nhìn
  xuống) trừ pixel trời ở CẢ HAI khung. View có `diff > 2 %` (đổi được bằng `--threshold`) là "affected";
  quá `--cap` thì lấy mẫu phân tầng theo `--stratify` (quota largest-remainder + xáo có seed); thêm mẫu
  `control` ngẫu nhiên có seed trong số view `diff ≤ --control-max`. Đầu ra là ids.json mà `ds_pano_ab` đọc.
- `fb_probe`: dải mặt tiền hàng 68..278 của mỗi khung, bỏ cây/UI xám/trời; mỗi bên cần ≥ 2000 pixel. Đo
  `medianS`, `medianV`, `chromaShare` (S > 0,25), `speckle` = phương sai Laplacian 4 lân cận của độ sáng
  sau `GaussianBlur(2)` trên mask đã ăn mòn 3 px, và `hueBins` (white/grey/cream/yellow/other, ưu tiên đúng
  thứ tự đó). Báo cáo trung bình mỗi bên + `ratio = game / real`.

### 5. Hiệu chuẩn (Opus chạy sau khi gộp, ngoài giờ cao điểm)

- **Null test:** 100 view với `--before == --after` (cùng khung). Kỳ vọng tie ≥ 60 %; trong số non-tie
  `|P(X) − 0,5| ≤ 0,05` (xem `orderBias`) và tỉ lệ AFTER 50 ± 5 %.
- **Known-direction:** 100 view, AFTER = khung B7, BEFORE = bản `make_triptych.py degrade --desat 0.35
  --flatten` của chúng. Khung nguyên vẹn phải thắng `facades` ≥ 80 % số non-tie. (`--flatten` chỉ là proxy
  cho việc xoá dải biển — nói rõ khi đọc kết quả.)
- **Chi phí:** `run` in `usdPerCall = usd / max(1, calls)`; mỗi lượt ghi thêm một dòng `_cost.jsonl` với
  `{at, calls, requests, usd, usdPerCall, promptVersion, stub}`. Tham chiếu: 2 khung (wave 6) ≈
  $0,00163/lời gọi; triptych ước ≈ $0,0024/lời gọi.

## Bẫy đã biết

- **Không bao giờ** để lộ thứ tự: đề, tên tệp `_s<s>.jpg`, user message và call file đều chỉ nói X/Y.
  Đọc `_key.json` chỉ ở `summary`/`orderBias`.
- Đề `v3-ab` không được chứa các từ `before`, `after`, `baseline` (mồi thứ tự) — đã kiểm bằng test.
- Python phải chạy `python -I` và tự chèn thư mục script vào `sys.path` trước `import pano_pair`
  (chế độ cách ly không có script dir trên đường tìm).
- `_key.json` là nguồn duy nhất của thứ tự; seed khác → dừng (mã 2) thay vì trộn ảnh cũ với thứ tự mới.
- `realUsable` của view lấy theo đa số mẫu; view bị loại vì > nửa số mẫu không dùng được REAL.
