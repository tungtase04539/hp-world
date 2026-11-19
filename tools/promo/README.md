# tools/promo — quay trailer trong game (PROMO1)

Công cụ quay hình **offline, bước thời gian cố định** từ chính game, chạy trên **Mac Studio** (Chrome thật + Metal). Không chạy trên laptop Windows: `capture.mjs` từ chối mở Chrome ở đó (trừ `--allow-windows`). Thư mục `tools/` không vào bản phát hành (`tools/pages_manifest.json` cấm `tools/**`).

| Tệp | Việc |
|---|---|
| `capture.mjs` | Điều phối: máy chủ tĩnh, Chrome, từng cảnh → ffmpeg, sidecar JSON |
| `clock.mjs` | Đồng hồ ảo cài trước mọi mã của game (`performance.now`, `Date`, rAF, hẹn giờ, `Math.random`) |
| `runtime.mjs` | Phần chạy trong trang: đặt máy quay, chủ thể, đám đông, hành động, đọc canvas |
| `camera.mjs` | Ngôn ngữ máy quay + kiểm khoảng trống (toán thuần) |
| `shots.mjs` | Lược đồ cảnh/phim, cỡ ảnh, kế hoạch khung, URL |
| `lint.mjs` | Kiểm tĩnh đường máy bằng địa hình + footprint nhà thật, không cần GPU |
| `ffmpeg.mjs`, `server.mjs` | Tham số mã hoá; máy chủ tĩnh 127.0.0.1 (+ đường `/__promo/`) |
| `film_tri_an_30s.json` + `.md` | **Sản phẩm chính**: phim 30 giây "Tri ân 20/11", 3:4 |
| `compose_tri_an_30s.mjs` | Ghép phim từ các cảnh đã quay (khung chia, khe, thẻ kết, tiếng) |
| `shots.json` + `edit.md` | Phụ: 32 cảnh rời + kế hoạch dựng 60/30/15 giây |

## Cách hoạt động

- **Đồng hồ**: game lấy thời gian từ `requestAnimationFrame` (`js/main.js:1197`), `THREE.Timer` → `performance.now()` (`:976`, `:1205`) và `Date.now()` (`:1217`). `clock.mjs` thay cả ba. Sau `engage()` không khung nào tự chạy; mỗi `step()` tiến đúng 1000/fps ms rồi gọi các callback rAF đúng một lần. Thời gian render thật dài bao nhiêu cũng không đổi mô phỏng; tab ẩn không ảnh hưởng.
- **Ba pha mỗi cảnh**: *hold* (mô phỏng đứng — `Timer.getDelta` trả 0 — máy đi trước dọc đường quay cho asset/LOD/shader nạp xong) → nhảy đồng hồ tới mốc cố định + gieo lại `Math.random` → *warm* (mô phỏng chạy, mặc định 3 s, không ghi) → *record*.
- **Ổn định**: hết một vòng đi trước mà `assetsBusy()` sai, `lmProc.pending` sai, số texture/geometry/program không đổi trong 2 vòng liền. Quá `--settle-timeout` thì vẫn quay và ghi cảnh báo.
- **Chụp khung**: cảnh thường đọc `canvas.toDataURL('image/png')` ngay trong cùng tác vụ với lượt vẽ (không mất mát, không dính HUD, không phụ thuộc bộ dựng hình của trình duyệt). Cảnh có HUD (`capture: "page"`) dùng `Page.captureScreenshot`.
- **Máy quay**: đặt `__hp._aerialCam = __hp.camera` để game bỏ `updateCamera`, rồi đặt tư thế máy trong móc `frame` (sau mô phỏng, trước lượt vẽ). Người chơi ẩn được neo ở `anchor` (tâm cull, NPC, giao thông).
- **Kiểm đường máy**: trước khi quay, lấy mẫu cả đường với `__hp.gh`, `__hp.footprints.topAt`, `__hpTreeRecs`; chạm đất/nhà/thân cây thì **bỏ cảnh** và ghi `<id>.clearance.json`.
- **Bỏ cảnh có lý do**: mất ngữ cảnh WebGL, khung không được vẽ, khung trống, sai TIER, GPU phần mềm, canvas sai cỡ, độ phân giải bị đổi giữa chừng, ánh sáng sai giờ. Không thay đổi mã sản phẩm; `js/main.js` vẫn 1798 dòng.

Tất định ở mức: cùng bước thời gian, cùng chuỗi `performance.now`/`Date.now`/`Math.random` từ khung warm đầu tiên. Không cam kết giống từng điểm ảnh giữa hai lần chạy (thứ tự nạp asset bất đồng bộ).

## Chạy trên Mac

Chuẩn bị một lần: `cd tools/qa && npm ci` (playwright-core), có `ffmpeg` trong PATH (hoặc `FFMPEG_PATH`), Chrome ở chỗ mặc định (hoặc `CHROME_PATH`).

```sh
# 1. Dựng bản dist của đúng commit cần quay (bản có trang trí tri ân "Chàm phượng" nếu quay phim 20/11)
node tools/deploy_pages.mjs --dry-run --commit <sha> --out ~/hp-promo/dist

# 2. Kiểm tĩnh (không GPU)
node tools/promo/lint.mjs --shots tools/promo/film_tri_an_30s.json
node tools/promo/capture.mjs --dry-run --shots tools/promo/film_tri_an_30s.json --aspect 3x4

# 3. PHIM 30 giây: bản nháp (nửa cỡ, 30 fps, đủ mọi khung) → ghép thử → xem
node tools/qa/gpulock.mjs run -- node tools/promo/capture.mjs --build ~/hp-promo/dist \
  --shots tools/promo/film_tri_an_30s.json --aspect 3x4 --draft --out ~/hp-promo/film-draft
node tools/promo/compose_tri_an_30s.mjs --in ~/hp-promo/film-draft --out ~/hp-promo/film-draft/out

# 4. PHIM: bản chính 2160×2880 @ 60, cảnh trung gian ProRes 422 HQ
node tools/qa/gpulock.mjs run -- node tools/promo/capture.mjs --build ~/hp-promo/dist \
  --shots tools/promo/film_tri_an_30s.json --aspect 3x4 --codec prores --out ~/hp-promo/film-master
node tools/promo/compose_tri_an_30s.mjs --in ~/hp-promo/film-master --out ~/hp-promo/film-master/out \
  --audio ~/hp-promo/mix.wav --endcard ~/hp-promo/endcard_2160x2880.png
```

`compose` ghi `…_3x4_master.mov` (ProRes 422 HQ), `…_3x4_2160x2880.mp4` và `…_3x4_1080x1440.mp4` (H.264 high, yuv420p, CRF 14, trần 80 / 35 Mb/s). GPU không dựng nổi 2160×2880 (lỗi `canvas`): thêm `--size 1620x2160` ở bước 4.

Thử khói 5 cảnh rời (bản nháp, khoảng vài phút mỗi cảnh):

```sh
node tools/qa/gpulock.mjs run -- node tools/promo/capture.mjs --build ~/hp-promo/dist --draft \
  --only s01_nhahat_binhminh,s05_cau_hvt_chieu,s14_xe_may_pho,s15_bien_dia_danh,s30_nhahat_dem \
  --out ~/hp-promo/smoke
```

Năm cảnh này thử lần lượt: cần trục + tua giờ, quỹ đạo cao độ tuyệt đối, xe trên ray + máy bám, chụp cả trang có HUD, phơi sáng đêm. Bản dựng chưa có trang trí tri ân: thêm `--without tribute-dressing`.

Chạy lại cùng lệnh thì cảnh đã xong (cùng cấu hình, cùng bản dựng) được bỏ qua; `--force` để quay lại. Mỗi cảnh có `<id>.json`: `status` (`done` / `degraded` = có bước chuẩn bị hỏng, đã quay phương án dự phòng / `failed`), `tier`, `gpu`, `quality`, `seed`, bản dựng, số khung, lỗi JS của trang.

## Thời gian và dung lượng (ƯỚC LƯỢNG — chưa đo, thay bằng số thật sau lượt chạy đầu)

| Cỡ | Mỗi khung | Cảnh 6 s (360 khung) | H.264 CRF 14 | ProRes 422 HQ |
|---|---|---|---|---|
| 1920×1080 @ 60 | 0,15–0,4 s | 1–3 phút + 1–2 phút nạp/ổn định | 25–45 MB | khoảng 330 MB |
| 3840×2160 @ 60 | 0,6–1,5 s | 4–9 phút + nạp | 100–180 MB | khoảng 1,3 GB |
| 2160×2880 @ 60 (phim) | 0,5–1,2 s | cả phim 2136 khung: 20–45 phút + 14 lần nạp | — | cảnh trung gian tổng khoảng 6 GB |

Phần lớn thời gian là mã hoá PNG trong trang và chuyển qua CDP, không phải dựng hình.

## Thêm một cảnh

1. Thêm object vào `shots.json` (lược đồ: `shots.mjs`; ví dụ gần nhất là cảnh cùng kiểu máy). Toạ độ là mét thế giới (+x Đông, +z Nam, gốc = tâm Nhà hát lớn); điểm máy `[x, cao so với mặt đất, z]`, hoặc `camera.y: "abs"`.
2. Kiểu máy: `static`, `dolly`/`track`/`fly`/`push`/`crane` (`path` hoặc `from`/`to`), `orbit`, `follow` (cần `subject`), `game` (máy của game, cho cảnh HUD). Tuỳ chọn: `lens.mm` (tương đương 35 mm, một số hoặc `[đầu, cuối]`), `ease`, `timing` (mốc `[giây, tiến độ]` để đổi tốc độ), `handheld`, `roll`.
3. Không có `subject` thì phải có `anchor` — đặt trên vỉa hè/quảng trường, không giữa lòng đường.
4. `node tools/promo/lint.mjs --only <id>` rồi `node --test tests/promo1_shots.test.mjs`.
5. Quay nháp một cảnh: `… capture.mjs … --draft --only <id>`.

Cảnh trong lô trường/ga: lint tĩnh coi cả lô là khối đặc, dùng `clearance.staticSkip`; kiểm trong trang vẫn chạy đủ.

## Kiểm thử (không cần GPU)

```sh
node --test tests/promo1_*.test.mjs
node --import ./tests/net/register.mjs --test tests/promo1_*.test.mjs
```

59 bài: toán máy quay, đồng hồ ảo trong cửa sổ giả, lược đồ + toạ độ + lint với dữ liệu thật, tham số ffmpeg + máy chủ tĩnh, runtime với game giả, phim (trục 1800 khung, lọt cổng đúng khung 300, tên qua chính sách tên, ghép thật bằng ffmpeg trên cảnh giả).

## Chưa kiểm được trước lượt chạy đầu trên Mac

Mọi thứ cần game thật: đồng hồ ảo với mã game thật (đặc biệt hẹn giờ ảo — nếu nạp asset chậm bất thường, thử `--native-timers`), đọc canvas ra đúng khung vừa vẽ, tín hiệu ổn định, `_aerialCam = camera` giữ được máy ở mọi nhánh, từng hành động (`mountMoto`, `kite`, `nq*`, `placeCard`, `phone`), đám đông cục bộ + thẻ tên, kiểm cây bằng `__hpTreeRecs`, tìm mốc chạng vạng, màu sau mã hoá, thời gian/dung lượng thật. Chi tiết riêng của phim: mục 7 trong `film_tri_an_30s.md`.
