# CIFIX10F — health world trong CI không có asset ngoài Git

**Đạt 3/3, 0 hỏng, 0 skip trong 402,72 giây trên cây không có asset ngoài Git.** World giảm từ 573,09 giây (hỏng) xuống 395,20 giây (đạt); giữ nguyên bài health gốc.

Base nguồn: **noibo `0941afee`**. `f47232a` là **box export của CIFIX10**, không phải SHA tồn tại trong repo chính. Snapshot local của lượt sửa là `55425b7355a88bf482e71aa412b8e19e7470a2bf`; cây ban đầu sạch. Đã đọc primer trước, CLAUDE.md, các mục KNOWLEDGE liên quan, báo cáo CIFIX10/CIFIX7 và tư liệu `/work/attach/CIFIX10-in/`. `jobs/CIFIX10.md` không có trong snapshot; attachment `orig_spec.md` là đặc tả XB2cHFUFU, nên không giả lập một tệp CIFIX10 bị thiếu. Tuân theo nhiệm vụ CIFIX10F và contract health/CIFIX7 được cung cấp.

## Input và cách tái hiện

Cùng Node 24.21.0, Chromium 156/SwiftShader, playwright-core 1.48.2, một Chromium mỗi lúc; worker, IndexedDB, timer và đồng hồ native. Không chạy test khác trong lúc đo browser. Không cài dependency.

Inventory hộp lúc bắt đầu: **1399 tệp / 401183507 byte ngoài Git** dưới `assets_lite/`: 100 GLB, 218 OGG, 239 KTX2, 840 gzip và 2 PNG. Danh sách đầy đủ tên/kích thước ở `/work/evidence/cifix10f/environment.json`. Browser/Playwright/esbuild toàn cục và `server/node_modules/` là công cụ/phụ thuộc cấp sẵn. Báo cáo CIFIX10 cũ chỉ nêu 100 GLB; không coi inventory lượt sửa là bằng chứng độc lập về toàn bộ input của lượt cũ.

Đã tạm đưa **tất cả** asset ngoài Git sang `/work/cifix10f-withheld-inputs/` trước khi chạy baseline và candidate. `no-assets-check.json` xác nhận không còn asset không được Git theo dõi trong cây phục vụ; asset tracked giữ nguyên. Sau khi kiểm xong đã trả lại đủ 1399 tệp ignored, có hash/kích thước trong `restored-inputs.json`. Không chỉ dùng `--model-root` vì tùy chọn cũ đó chỉ loại GLB, vẫn để horizon/âm thanh lọt vào phép đo. Không dùng input mô hình tổng hợp hay chép dependency/asset vào Git.

## Chẩn đoán trước sửa

Lệnh chính xác từ gốc repo:

```sh
XB2CHF_HEALTH_OUT=/work/evidence/cifix10f/before node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb2c_health.test.mjs
```

Baseline chỉ thêm quan sát stage/predicate, không đổi hành vi/timeout/assert; patch này được giữ trong `diagnostics-only.patch`. Wrapper cutoff 1200 giây. Kết quả **2 đạt / 1 hỏng / 0 skip**, exit 1, **581,34 giây**. Không tái hiện mức 1111 giây người soát báo, nhưng tái hiện `false !== true` của bài world trên cùng kiểu input CI. Giữ kết quả người soát là bằng chứng độc lập, không thay bằng lần đo nhanh hơn này.

Cả bốn snapshot world đều có LOD0 đích khác boot, còn resident sau sáu render, reload có hit, **0 cache error / worker timeout / GL upload error**. Hai predicate cuối trả false là `unexpectedHttpErrors` và `unexpectedConsoleErrors`, **16 sự kiện mỗi loại**. URL thiếu ngoài bộ lọc optional cũ:

```text
http://127.0.0.1:46323/assets_lite/horizon/land.png?v=0120be106238e95d8db230ce960061a1defa15ec
http://127.0.0.1:46323/assets/horizon/land.png?v=0120be106238e95d8db230ce960061a1defa15ec
http://127.0.0.1:46323/assets_lite/audio/ambience/ambience-street.ogg?v=c6b2fab16e144d6d47e8a347e7cb1878009e20db5cdf8d166e566d443315a8e2
```

`before-summary.json` và `before/world/health.json` giữ đầy đủ stage, predicate, URL, event cache và khoảng nghẽn main thread. Read-only snapshots `before-live-*.json` lấy từ chính Page đang chạy qua Node inspector, không mở browser thứ hai hay điều khiển game.

## Sửa probe

`tools/qa/gfx/xb2chfu_health.mjs`:

- Nhận horizon blob **được liệt kê trong manifest** và âm thanh ở cả `assets/audio/` lẫn `assets_lite/audio/` là input tùy chọn **chỉ khi tệp thực sự vắng và HTTP 404**. Giữ nguyên log URL/console thô; JS, kit texture, đường dẫn horizon sai, tệp có mặt nhưng hỏng, HTTP khác 404, lỗi request không bị hủy vẫn fail.
- Giữ rAF tại sự kiện thật `hp3d:boot-ready`, dùng Start và teleport/streaming production, resume đủ sáu callback render world rồi giữ lại trước snapshot/reload. Trước đây rAF chỉ giữ sau các import/chọn ô; các frame world CPU chen vào các lệnh Playwright làm bước target mất 18,89–46,49 giây. Không đổi geometry, scene, profile, LRU hay fixture vị trí; native timers/worker/IDB vẫn chạy. Thời gian trước/sau là thời gian hoàn tất kiểm chức năng, không phải FPS/hiệu năng GPU.
- Ghi JSON từng stage ngay khi bắt đầu/kết thúc, predicate theo snapshot và tổng. Deadline phía Node chặn cả `page.evaluate` bị treo: renderer/Start-ready 120 s mỗi bước; streaming/sáu render 60 s; bước khác 30 s; tổng world 780 s; snapshot lỗi tối đa 5 s. Lỗi runtime/worker kết thúc chờ ngay. Đây là giảm thời gian chờ của harness, không nới deadline cache/worker.

**Không skip world vì thiếu asset.** Áp dụng luật CIFIX7 bằng fallback thủ tục sẵn có và phân loại optional 404 tường minh, không bỏ bất kỳ kiểm chứng cache/world nào. `tests/gfx_xb2c_health.test.mjs` giữ nguyên byte, kể cả các assertion T1/T3, reload hit, LOD0 ngoài boot, resident sau render, cache-open và 0 timeout/GL error. Probe còn in `renderedFrames:6` và kiểm title đã ẩn. Không đổi production code, asset/ASSETS_SHA, cap T1 16 MiB/T3 96 MiB, cache 1500 ms / worker 30000 ms, ABI `xb2ch-1` hay tools/ai.

## Kiểm thử và bàn giao

Cùng lệnh CI ở trên, lần sau đặt `XB2CHF_HEALTH_OUT=/work/evidence/cifix10f/after`; cutoff wrapper **900 s**, lệnh tự thoát 0 trước cutoff. Chỉ chạy tệp health và test của probe sửa:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb2c_health_probe.test.mjs
```

| Lượt | Đạt | Hỏng | Skip | Giây |
|---|---:|---:|---:|---:|
| Health baseline không asset | 2 | 1 | 0 | 581,34 toàn lệnh / 573,09 world |
| Health candidate không asset | 3 | 0 | 0 | 402,72 toàn lệnh / 395,20 world |
| Hai regression trên khối private trích nguyên từ baseline | 0 | 2 | 0 | 0,10 |
| Test probe candidate, gồm cả hai regression | 4 | 0 | 0 | 0,31 |

Hai ca fails-on-base là `absent manifest horizon inputs use the optional 404 contract without hiding required resources` và `boot-ready holds queued frames and the sixth world render holds again without losing callbacks`. Do helper cũ nằm private/inline, phép kiểm base trích nguyên các khối phân loại/rAF từ `git show 55425b7:tools/qa/gfx/xb2chfu_health.mjs` vào `baseline-extracted-probe.mjs`, rồi chạy cùng assertion; đây là kiểm khối mã baseline, không gọi nó là một lần chạy nguyên module cũ. Hai ca còn lại kiểm HTTP 503/tệp có mặt nhưng lỗi/required texture và deadline callback mất. Không thêm skip/todo, không giảm kỳ vọng.

Một candidate sơ bộ được chủ động dừng ở **41,30 s**, sau 2 test đạt, world bị cancel, để bổ sung URL `assets_lite/audio` vừa được bảng baseline chỉ ra. Giữ `attempt1-aborted*`, không cộng lần bị ngắt vào kết quả hoàn tất. Candidate cuối khớp hash đã ghi trước chạy; `source-verification.json` xác nhận health gốc và mã production không đổi.

Thời gian từng giai đoạn, **trước → sau**, đơn vị giây:

| Profile/lượt | Dựng tới renderer | Ready trước Start | Click + ẩn title | Chọn/teleport ô | Chờ streaming | Sáu render |
|---|---:|---:|---:|---:|---:|---:|
| T1 cold | 48,89 → 47,51 | 28,05 → 26,67 | 9,76 → 1,12 | 19,50 → 0,48 | 2,02 → 7,02 | 3,01 → 5,02 |
| T1 reload | 42,22 → 45,51 | 27,79 → 26,95 | 11,27 → 0,03 | 18,89 → 0,64 | 2,02 → 8,12 | 2,86 → 5,16 |
| T3 cold | 51,63 → 50,39 | 46,60 → 35,78 | 14,28 → 1,02 | 46,49 → 0,96 | 5,11 → 12,02 | 6,30 → 8,82 |
| T3 reload | 56,71 → 47,80 | 49,86 → 40,00 | 14,36 → 1,03 | 38,62 → 1,11 | 3,08 → 2,03 | 5,62 → 10,31 |

Lệnh reload document riêng T1 **1,75 → 1,53 s**, T3 **4,06 → 2,74 s**; bảng reload vẫn bao gồm toàn bộ dựng lại, Start, streaming và render. Chờ streaming sau sửa có thể dài hơn vì đã giữ frame sớm, chưa làm phần việc đó trong các frame thừa trước target. Các bước tách riêng và toàn bộ số thô ở `comparison.json`; không suy luận hiệu năng GPU từ chúng. Bản cũ còn có hai wait 900 s, các wait 300 s và `page.evaluate` đợi render không deadline; bản mới giảm các giới hạn đó, không coi một timeout mới là thành công.

| Profile | Ô đích (boot `0,0`) | Hit/miss cold | Hit/miss reload | Cache op lớn nhất cold/reload |
|---|---|---|---|---|
| T1 | `1,-6`, 1 nhà/16 nhà lân cận | 0/10 | 8/3 | 20,4 / 68,9 ms |
| T3 | `0,-6`, 4 nhà/170 nhà lân cận | 0/11 | 11/2 | 512,7 / 680,8 ms |

Cả bốn load có **6 render thật**, title ẩn, target còn resident, cache open hoàn tất, **0 cache error / worker timeout / GL upload error**. Module worker/cache vẫn dùng native IDB, cùng context/origin và reload; packet byte-exact, 3 hit mỗi reload T1/T3, giữ ca chặn main thread 1750 ms. World cuối có **0 page error / HTTP bất ngờ / console bất ngờ / request failure bất ngờ**; giữ **64 HTTP 404 tùy chọn và 44 console tùy chọn** trong JSON. Đây không phải kiểm giao đủ model/âm thanh/horizon hay QA GPU thật.

Đã sửa `docs/CIFIX10_REPORT.md` và cả hai mục CIFIX10 trong KNOWLEDGE để rút kết luận CI đạt, ghi đúng source base và phân biệt box export. KNOWLEDGE cập nhật cùng commit mã/probe. Không sửa asset, tools/ai, package, symlink hay tệp cấu hình bị cấm; không push.

Bằng chứng chính dưới `/work/evidence/cifix10f/`: `environment.json`, `no-assets-check.json`, `before.tap`, `before-result.json`, `before/world/health.json`, `before-summary.json`, `after.tap`, `after-result.json`, `after/health.json`, `after/world/health.json`, `comparison.json`, `probe-unit-base.tap`, `probe-unit-after.tap`, `after-source-hashes.json`, `source-verification.json`, `restored-inputs.json`. Log và JSON được ghi dần trong lúc chạy, không chỉ khi kết thúc.

Selector chỉ lập kế hoạch code **23/1226 tệp, full=false** (`selector-plan-code.json`); các scanner/AI/v2 ngoài khu vực sửa không chạy theo mục 3 của nhiệm vụ. Không có dòng `TEST_SELECT pass=...` vì không thực thi selector toàn danh sách. Nghiệm thu sau commit dùng `node /work/attach/primer/accept_check.mjs --tag CIFIX10F --spec /in/task.md --report docs/CIFIX10F_REPORT.md --no-tests --out /work/evidence/cifix10f/accept.json`; `--no-tests` tránh chạy thêm ngoài phạm vi, không thay thế hai lệnh kiểm đã hoàn tất ở trên. Kết quả lưu tại `accept.log/json`.

STATUS: GO
