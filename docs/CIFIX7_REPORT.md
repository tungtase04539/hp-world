# CIFIX7 — khôi phục kiểm tra worker/cache world trong CI

Base hộp: `b57db1005c971af664fc65414103249c1fb2cbff`, cây ban đầu sạch. Đã đọc primer, CLAUDE.md, phần XB2c của KNOWLEDGE.md và tư liệu CIFIX7; dùng `culprit.diff`, không tìm/dựng lại tổ tiên noibo. Node 24.21.0, Chromium 156/SwiftShader, playwright-core 1.48.2. GLB lite có sẵn trong hộp, là input ngoài Git.

## Nguyên nhân gốc

`culprit.diff` thêm bài world với guard `fs.access('../assets_lite/nhahat.glb')`, thiếu thì `t.skip('ENV: full lite asset set unavailable')`. CI có browser nhưng không có input ngoài repo này, nên **2 đạt / 0 hỏng / 1 skip**. Đây là nguyên nhân chính xác của skip đính kèm, không phải thiếu Chromium/playwright.

Trên base hiện tại có lite, chạy đúng lệnh được giao cho **2 đạt / 1 hỏng / 0 skip**, exit 1, khoảng 610 giây. Vì vậy không thuộc trường hợp “đã xanh”. Log: `/work/evidence/cifix7/health-before.tap`; dữ liệu: `health-before-world.json`.

Khi cho bài world chạy, ba vấn đề trước đó bị guard che mất lộ ra:

1. Probe dùng predicate `async` trong `page.waitForFunction`; Playwright 1.48.2 kiểm truthy của Promise, không await kết quả (`lib/server/frames.js:1396`). Bốn snapshot base đều chỉ có `lod0:0,0`, chưa có ô đích `0,1`. Vì vậy phép đo cũ chưa chứng minh streaming sau Start.
2. Deadline IndexedDB chạy trên main thread bị render chặn. Base T3 cold `put` timeout sau **3193,7 ms**, main-thread gap cùng cửa sổ **7284,3 ms**; reload `touch` timeout **7698,3 ms**, gap **11316,4 ms**. Worker timeout và GL upload error đều 0. Đây là callback/deadline bị chặn, không phải phép đo hiệu năng GPU.
3. Priority queue chỉ được tính khi enqueue. Khi viewer chuyển ô, shell của vùng cũ vẫn đứng trước detail vùng mới, sinh thêm packet và eviction trước khi tới ô cần đo. Test mới tái hiện lỗi thứ tự này trước sửa.

Ngoài ra, phép đo persistence cũ mặc nhiên đòi cache hit trên một vòng đi có working set vượt cap LRU. Chẩn đoán T3 giữ nguyên tuyến C2, sau sửa deadline/priority, cho **0 hit / 5 miss / 0 cache error** ở cả cold/reload; hash từng khóa và signature trùng nhau, `storedSignature:null`. Tái dựng packet từ index/shop-state trong các khóa miss cho tổng **111755101 byte**, vượt cap T3 **100663296 byte**. Các packet boot, LOD0 C2 và shell đẩy nhau ra, nên không có bảo đảm hit khi lặp lại. Đây không phải lỗi invalidation. Evidence: `t3-diagnostic/health.json`, `t3-key-packet-sizes.json` và log tương ứng; phép tái dựng dùng builder/data theo dõi, không phải số đo GPU.

## Sửa gì

- `js/gfx/kits/cache.js:33`, `:39`: chẩn đoán miss/eviction; `:49`: cầu cache RPC giữ stats và packet.
- `js/gfx/kits/worker.js:14`: dùng chính `openKitCache` trên worker hình học sẵn có; quy đổi timestamp về timeOrigin của trang. `:30`: kiểm kiểu `op` trước khi định tuyến RPC, để message sai kiểu tiếp tục nhận lỗi giao thức thay vì làm chết worker.
- `js/gfx/kits/runtime.js:134`: mở cache một lần sau warm, dùng worker khi có; đường no-worker giữ API cache cũ. `:301`: tính lại queue priority theo viewer, giữ boot barrier trước Start và ưu tiên detail ô hiện tại sau Start.
- `tools/qa/gfx/xb2chfu_health.mjs:85`: chạy được khi thiếu input GLB/âm thanh ngoài repo, dùng fallback thủ tục vốn có của game; giữ URL/console thô và chỉ phân loại optional khi tệp thật sự vắng và HTTP 404. Mã JS, texture kit, model có mặt nhưng lỗi và HTTP khác vẫn fail. `--model-root` tái hiện input CI bằng thư mục rỗng, không di chuyển asset.
- `tools/qa/gfx/xb2chfu_health.mjs:143`, `:164`: probe import runtime trước, poll `loaded.has()` đồng bộ và kiểm ô đích còn resident sau sáu render thật. Chọn khu dân cư thật, trong world bounds, khác ô boot, theo thứ tự deterministic để phép persistence dùng working set vừa cap. Toàn bộ production data/queue/geometry vẫn chạy.
- `tools/qa/gfx/xb2chfu_health.mjs:114`, `:167`: harness CPU giữ rAF trong lúc production `world.updateFarHide`/streaming chạy bằng clock native rồi resume sáu render world thật; JSON in `framesHeldWhileStreaming:true` và `msaa:0`. Đây là điều khiển kiểm tra chức năng trong SwiftShader, không phải số đo hiệu năng.

Giữ deadline **cache 1500 ms / worker 30000 ms**, các cap **T1 16 MiB / T3 96 MiB**, LRU, signature, geometry ABI `xb2ch-1`, radius, material/luminance. Không đổi asset/ASSETS_SHA, package hay tools/ai; không push/deploy.

## Test đổi và bằng chứng yêu cầu

`tests/gfx_xb2c_health.test.mjs:40`: bỏ đúng guard sentinel GLB; giữ mọi assertion world cũ (title đóng, LOD0 ngoài boot, ô đích resident, reload có hit, 0 cache/worker timeout, 0 GL upload error). Bài module (`:26`) giữ assertion cũ, thêm chặn main thread **1750 ms** trong lúc worker ghi cache thật và đòi sự kiện `put` hoàn tất trên worker. Không thêm skip/todo hoặc nới deadline/ngưỡng.

Bằng chứng từ `/work/attach/CIFIX7-in/orig_spec.md`:

- Dòng 24–27: “second load AFTER streaming at least one lod0 cell (not just title/Start) has hits > 0 and 0 worker/cache timeouts, on T1 and T3”; GL audit 0. Các kỳ vọng này giữ nguyên.
- Dòng 28–29 chỉ yêu cầu ENV skip khi **Chromium/playwright-core unavailable**. Cũ → mới: **thiếu nhahat.glb thì skip toàn bài** → **chạy world và cache thật với fallback model sẵn có**. Guard model ngoài Git không phải điều kiện đã được yêu cầu.
- Dòng 31–32 cho phép URL 404 phải được “list each URL and fix or mark optional”. Cũ → mới trong probe: **mọi 404 fail hoặc bị che bởi skip** → **giữ bằng chứng, đánh dấu riêng model/audio ngoài repo thực sự thiếu**. Không coi đây là kiểm đủ model/audio, cũng không giải thích các 404 lịch sử trên GPU host.
- Mục 3 không ghim vị trí C2; C2/ROI cố định thuộc mục 1 đo luminance. Cũ → mới của fixture persistence: **vòng C2 đòi hit dù working set vượt cap** → **một ô LOD0 mới ở khu thật có working set vừa cap**, vẫn đi qua boot/Start/stream/render/reload, dùng cùng assert và cache production. Số byte và miss-key ở trên chứng minh giả định cũ về LRU không hợp lệ. Không tăng cap hay biến miss thành hit.

`tests/gfx_xb2c_cache.test.mjs:144`, `:171` thêm hai test: RPC round trip/persistent hit/quota, và mất transport phải disable persistence/tính failed read là miss như API cũ. Test transport đã hỏng trước sửa counter (**8 đạt / 1 hỏng**). `tests/gfx_xb2c_runtime.test.mjs:187` thêm test viewer di chuyển phải đổi ưu tiên queue, hỏng trước sửa (**14 đạt / 1 hỏng**). Không đổi kỳ vọng test cũ trong hai tệp này. `tests/gfx_xb2c_worker.test.mjs:20` thêm test gửi op dạng số/null/unknown, đòi lỗi giao thức rõ ràng rồi gửi init hợp lệ để chứng minh message loop còn sống. Test này bắt một lỗi trong routing RPC mới thêm khi rà soát: trước guard typeof **2 đạt / 1 hỏng / 0 skip**, `worker-route-before.log`; guard đã được sửa. Không đổi hai test worker cũ.

## Kiểm thử

Lệnh bắt buộc, từ gốc repo:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb2c_health.test.mjs
```

| Lượt | Đạt | Hỏng | Skip | Bằng chứng |
|---|---:|---:|---:|---|
| CI đính kèm, thiếu lite | 2 | 0 | 1 | `failures.txt` |
| Base hiện tại, có lite | 2 | 1 | 0 | `health-before.tap` |
| Lệnh riêng `8f721d8`, có lite | 3 | 0 | 0 | `health-after.log`, `health-after/` |
| Mã cuối `c88e19e`, trong selector | 3 | 0 | 0 | `health-acceptance/` (tệp đã hoàn tất trước timeout tổng) |

Kiểm tra khu vực:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb2c_cache.test.mjs tests/gfx_xb2c_worker.test.mjs tests/gfx_xb2c_runtime.test.mjs tests/gfx_xb2c_ff.test.mjs
```

Đã đạt **42 / 0 hỏng / 0 skip** sau guard kiểu RPC và test malformed message, `unit-after.log`. Lượt trước guard: **41 / 0 / 0**, `unit-before-route.log`. Lượt đầu trước khi thêm bốn test: **38 / 0 / 0**. Bài module với main-thread stall 1750 ms đã đạt cả T1/T3, reload mỗi profile 3 hit, packet byte-exact, 0 lỗi; `health-after/health.json`. Bài world cuối dùng ô `1,-6` ở `[423.363, -1513.216]` (1 nhà trong ô, 16 nhà trong vùng lân cận), khác ô boot `0,0`. Reload **T1: 8 hit / 1 miss**, **T3: 11 hit / 2 miss**; cả bốn load 0 cache error, 0 worker timeout, 0 GL upload error. Page/console/HTTP/resource error đều 0; cache op lâu nhất T3 cold **1117,6 ms**, reload **850,1 ms**, không vượt deadline worker-native. Không có eviction trong working set cuối. Tổng thời gian lệnh 547,6 giây; đây là kiểm chức năng CPU, không phải số đo perf GPU. Dữ liệu: `health-after/world/health.json`.

Trên mã cuối `c88e19e`, cả bốn world load đạt: T1 reload **8 hit / 3 miss**, T3 reload **6 hit / 5 miss**; cache/worker/GL/page/console/HTTP/resource error đều 0. Cache op lớn nhất T3 cold **907,2 ms**, reload **907,5 ms**. Dữ liệu: `health-acceptance/world/health.json`; bài module cũng đạt cả hai profile, mỗi reload 3 hit.

Các lần chẩn đoán hỏng/ngắt giữ đầy đủ trong evidence, không tính là đạt: attempt1 hết 300000 ms vì publication bị render CPU chặn; attempt2/3 được ngắt sau khi xác nhận 0 hit; attempt4 đủ hai profile vẫn hỏng T3 (reload put **1501,1 ms** trên worker, deadline giữ 1500 ms); `t3-diagnostic` xác nhận vòng eviction với khóa không đổi. Những lần thử fixture chưa đạt đã được thay bằng phép đo cuối và runtime repriority có test hồi quy.

Kiểm điều kiện CI thiếu model: `node /work/evidence/cifix7/no-models-run.mjs` gọi cùng `browserKitHealth({world:true,modelRoot:'/work/evidence/cifix7/empty-models'})` với thư mục rỗng, không sửa/di chuyển asset. Kết quả **pass=true**, cả bốn world load đạt; T1 reload **9 hit / 5 miss**, T3 reload **8 hit / 3 miss**; cache/worker/GL/page error đều 0. **44 HTTP 404**, tất cả optional, 0 unexpected HTTP/console/resource error. Không skip. Dữ liệu và script: `no-models/health.json`, `no-models.log`, `no-models-run.mjs`.

Các URL 404 duy nhất (đều model bị ẩn có chủ đích):

```text
http://127.0.0.1:40777/assets/N1_Nam.glb
http://127.0.0.1:40777/assets/lechan.glb
http://127.0.0.1:40777/assets/n2s/N1_body_male.glb
http://127.0.0.1:40777/assets/npc4_P2_l0_f1.glb
http://127.0.0.1:40777/assets_lite/N1_Nam.glb
http://127.0.0.1:40777/assets_lite/lechan.glb
http://127.0.0.1:40777/assets_lite/npc4_P1_l0_f0.glb
http://127.0.0.1:40777/assets_lite/npc4_P2_l0_f0.glb
http://127.0.0.1:40777/assets_lite/npc4_P2_l0_f1.glb
```

Selector planning chọn **170/1205 tệp**, không phải FULL. Chạy kiểm nghiệm thu sau khi commit, bao gồm selector và chạy lại từng tệp hỏng trên base để phân loại:

```sh
XB2CHF_HEALTH_OUT=/work/evidence/cifix7/health-acceptance node /work/attach/primer/accept_check.mjs --tag CIFIX7 --tests-timeout-sec 1320 --out /work/evidence/cifix7/accept-full.json
```

Lượt nghiệm thu đầu đã được ngắt để sửa lỗi routing RPC dạng số vừa tái hiện; `accept-interrupted.json`, `health-acceptance-interrupted/` giữ phần đã chạy, không tính là đạt. Lượt sau trên `c88e19e` **trượt do budget tổng**: `test_select --run quá 1122s`, `ACCEPT_SUMMARY ok=0 status=GO fails=tests_timeout`. Budget 1320 s do tác tử chọn dành 198 s cho phân loại base, quá ngắn cho 170 tệp; đây không phải deadline cache/worker. `accept-full.json/log` giữ nguyên kết quả thất bại. Không có dòng TEST_SELECT tổng hợp hoàn chỉnh, nên chưa tuyên bố cả selector đã đạt.

Đang hoàn tất bằng runner chuẩn của selector theo lượt riêng, không đổi test hoặc thêm skip:

```sh
node /work/evidence/cifix7/selector-batch.mjs
```

`selector-final-plan.json` vẫn chọn **170/1205**, full=false. Script dùng trực tiếp `runTests`/`loadSerial` của `/work/attach/primer/test_select.mjs`, giữ cờ/concurrency/serialOnly mặc định. Tái sử dụng 5 tệp đã chạy xong trên cùng mã (health 3/0/0 và khu vực 42/0/0), chạy 165 tệp còn lại để có output đầy đủ; mọi tệp hỏng sẽ được chạy lại trên base bằng `classifyFailures` của công cụ nghiệm thu. Kết quả đang ghi vào `selector-batch.log`; không coi lượt bị cắt là đạt.

Các phép đo C2 lớn vẫn là giới hạn đã ghi nhận: cap LRU không bảo đảm hit cho working set vượt cap; ghi packet lớn trong hộp có thể chạm deadline thật. Kết luận CIFIX7 dùng fixture persistence sau Start đúng yêu cầu tối thiểu, giữ chính sách best effort/cap/deadline, không khẳng định mọi vòng C2 đều được cache hay mọi model/âm thanh đã được kiểm đủ. Mọi evidence nằm trong `/work/evidence/cifix7/`; chỉ một Chromium mỗi lúc.

STATUS: NO-GO: nghiệm thu chạm budget 1122 giây; đang hoàn tất selector theo lượt riêng
