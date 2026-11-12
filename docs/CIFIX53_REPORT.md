# CIFIX53 — kiểm lại health thế giới T1/T3 sau CIFIX48

Lượt tái hiện đầu, hai tệp đích **đã xanh trên `f9f67afc5c13773b5e6de2d52595c8db62b2db30`** bằng đúng lệnh CI, trước mọi sửa đổi: **2 đạt / 0 hỏng / 0 skip / 0 hủy**, hai lệnh đều exit **0**. Lượt xác nhận trên cùng mã/test giữ nguyên đạt **1/1/0**: T1 xanh, T3 lỗi cache `index` ở reload. Giữ nguyên kết quả đỏ này; không nhận hai tệp là ổn định hoặc CI đã được sửa. Theo mục 1 của CIFIX53, không sửa mã/test đã xanh ở lượt tái hiện đầu.

Đã đọc primer đầu tiên, `CLAUDE.md`, phần liên quan của `KNOWLEDGE.md`, báo cáo CIFIX48, đặc tả NX192F, patch thủ phạm và log CI đính kèm. Cây ban đầu sạch. Không tìm merge thủ phạm bằng Git hoặc dựng lại tổ tiên noibo.

## Nguyên nhân đã chứng minh và giới hạn

NX192F thêm deadline từng pha, hạn readiness riêng T1/T3 và tách hai tệp world. `culprit.diff:255`, `:300`, `:510` cho thấy hai test mới giữ yêu cầu vào game, stream ô LOD0 khác ô boot, đủ sáu render thật, reload cùng origin/context có cache hit và không lỗi worker/cache/GL. NX192F F1 yêu cầu **“Never relax a predicate”**; F2 yêu cầu **“Fix the INPUT SET, not the predicate”** và **“If the inputs cannot be completed, STATUS: NO-GO: inputs with exact missing list.”** Việc khôi phục asset trên máy nghiệm thu NX192F không cấp chúng cho runner CI.

CIFIX48 đã có hook renderer thật tại `tools/qa/gfx/xb2chfu_health.mjs:176`, checkpoint tại `:224`, join mở rộng ô boot tại `:237`, tick streaming khi giữ frame tại `:266` và xử lý đúng 404 của hai warm NPC tùy chọn trong `js/gfx/late_warm.js`. CIFIX53 không lặp lại các sửa đổi đó.

Log **vòng CIFIX53** có hai biểu hiện riêng:

- **T3: lỗi đầu vào bắt buộc.** Tất cả 21 phase row đạt; cả hai load có `pass:true`, reload **7 cache hit**, 0 cache error, 0 page error, 0 resource failure và 0 GL upload error. Kết quả chung vẫn `pass:false` vì **6 HTTP 404 + 6 console error** của cùng URL `/assets/horizon/land.png?v=0120be106238e95d8db230ce960061a1defa15ec`. `js/horizon_city.js:157` tải ảnh này; nó không thuộc danh sách model/audio tùy chọn tại `tools/qa/gfx/xb2chfu_health.mjs:158`. Bộ lọc `:311` và predicate `:315` đang từ chối đúng lỗi. Không có timeout readiness hay cache ở log T3 này.
- **T1: renderer crash khi quan sát frame.** Qua renderer, readiness, Start, teleport và LOD0; sau đó `xb2c_phase_timeout:post_frames:15000`, snapshot trả `page.evaluate: Target crashed`. Log có 404 horizon lite và model ngoài Git, nhưng không có crash dump hay bằng chứng OOM. Chưa chứng minh vì sao renderer crash; không quy nó cho thiếu horizon, thời gian deadline hoặc RAM. Lượt tái hiện hiện tại qua cả hai lần quan sát sáu render trong deadline cũ.

Chính runner hiện tại checkout rồi chạy `git clean -q -ffdx -e node_modules` tại `phaseD/noibo_ci.mjs:429`; mount tại `:543` không cấp cohort asset. Vì vậy asset không theo Git được cấp cho hộp không xuất hiện tự động ở CI. Đây là đối chiếu nguồn chỉ đọc, không thay chính sách runner.

**Lỗi khác quan sát trong lượt xác nhận T3:** mọi phase đều đạt, 0 page/HTTP/console/resource/GL error, 0 worker timeout; load đầu `pass:true`, cache **8 miss / 43.353.176 byte / 0 error**. Reload mở IDB trong **14,7 ms**, sau đó worker ghi `index:error` sau **1.504 ms**, lỗi `kit cache timeout`; cache bị vô hiệu hóa, **0 hit / 6 miss / 0 byte / 1 error**, load hai `pass:false`. Hạn cache vẫn **1.500 ms** (`js/gfx/kits/render_consts.js:156`); `js/gfx/kits/cache.js:30` duyệt index bằng cursor dưới cùng deadline và `:14` vô hiệu hóa cache khi lỗi. Đây là lỗi cache `index` thực sự quan sát được trên mã giống base từng byte; chưa chứng minh vì sao thao tác IDB này vượt hạn hoặc quan hệ nhân quả với NX192F. Main-thread gap giao với thao tác không chứng minh worker IDB bị main thread chặn. Không gán lỗi này cho horizon hay lấy thời gian CPU hộp để tối ưu runtime. Không sửa cache, tăng hạn hoặc chạy lại đến xanh. Kết quả NO-GO bao gồm cả lỗi mới quan sát này.

## Đầu vào và bằng chứng

Chromium **156.0.8078.73**, Playwright từ `PW_PATH=/usr/local/lib/node_modules/playwright-core/index.mjs`; cả hai test thực sự chạy, không ENV skip. Hộp có giới hạn 4 CPU và 6.656 MiB RAM; không dùng thời gian SwiftShader làm kết luận hiệu năng/GPU.

Đã đối chiếu toàn bộ `content/horizon/manifest.json`: **842/842 tệp lite hiện có, đúng kích thước và SHA-256**; cohort full **0/842**. HTTP harness hiện có fallback từ `/assets/` sang `/assets_lite/` tại `tools/qa/gfx/xb2chfu_health.mjs:166`; hai lệnh đích đạt với chính cơ chế này. Không khôi phục, sửa hay commit asset.

Danh sách **đã chứng minh thiếu ở CI** từ log, không suy thành toàn cohort:

```text
T1: /assets_lite/horizon/land.png?v=0120be106238e95d8db230ce960061a1defa15ec
T3: /assets/horizon/land.png?v=0120be106238e95d8db230ce960061a1defa15ec
```

Cần cấp cohort lite ghim đã kiểm manifest cho runner để đáp ứng cả hai URL qua fallback hiện có, rồi chạy lại nguyên hai lệnh CI. Việc cấp input không nằm trong bản vá mã/asset được phép của CIFIX53. Cần giữ log crash nếu T1 vẫn lỗi sau khi đủ đầu vào.

Bằng chứng lưu tại `/work/evidence/cifix53/`: bốn `before/after-{t1,t3}.tap`, `*-summary.json`, `*.run.json`, `run-summary.json`, JSON cuối đầy đủ `after-{t1,t3}-health.json.gz`, `after-t3-failure-summary.json`, `ci-summary.json`, JSON/log CI gốc nén gzip, `horizon-inventory.json.gz`, `horizon-summary.json`, `environment.json`, `unchanged-contracts.json` và `progress.md`. Các tệp `*-live.json.gz` của lượt đầu chỉ là checkpoint đang chạy được giữ trước khi test tự xóa thư mục tạm, không được gọi là health.json hoàn chỉnh. Hai JSON cuối của lượt xác nhận có đủ 21 phase row, gồm `close` và kết quả tổng cuối; script quan sát ngoài repo chỉ chép JSON, không can thiệp browser.

## Lệnh và kết quả trước/sau

Chạy riêng, tuần tự từ gốc repo, một Chromium mỗi lúc:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb2c_health_world_t1.test.mjs
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb2c_health_world_t3.test.mjs
```

| Tệp | Trước: đạt/hỏng/skip | Exit trước | Thời gian trước | Xác nhận: đạt/hỏng/skip | Exit xác nhận | Thời gian xác nhận |
|---|---:|---:|---:|---:|---:|---:|
| world T1 | 1/0/0 | 0 | 228.816,5 ms | 1/0/0 | 0 | 234.487,9 ms |
| world T3 | 1/0/0 | 0 | 295.639,0 ms | 0/1/0 | 1 | 334.788,8 ms |

Ở lượt đầu, mỗi tệp in 21 phase row thành công và dòng tổng `true`; không phase timeout. Hạn `post_frames` vẫn **15.000 ms**, readiness vẫn T1 **150.000 ms**, T3 **240.000 ms**. Tổng health lần lượt **228.077,6/565.000 ms** và **295.026,7/745.000 ms**. Readiness first/second: T1 **103.911,9/97.454,6 ms**, T3 **136.154,2/118.615,5 ms**; post_frames first/second: T1 **6.643,9/6.277,7 ms**, T3 **12.721,9/11.904,7 ms**. Đây là bằng chứng hạn chức năng, không phải phép đo hiệu năng.

Ở lượt xác nhận, T1 health `pass:true`, tổng **233.737,8 ms**, reload **6 hit**, mọi gate lỗi rỗng. T3 health `pass:false`, tổng **334.129,5 ms**; tất cả 21 phase row vẫn đạt, gồm post_frames **13.800,9/12.884,6 ms**, nhưng gate cache đúng luật từ chối `index` timeout như mô tả trên. Tổng bốn lần thực thi: **3 đạt / 1 hỏng / 0 skip / 0 hủy** trên hai tệp; không gọi 4 lần là 4 tệp khác nhau. Không có runtime thay đổi giữa các lượt.

Không có lượt “sau sửa runtime” vì không sửa runtime. Không thêm/đổi/xóa test, kỳ vọng, threshold, skip hoặc todo; ngoại lệ “test sai” không được sử dụng. `unchanged-contracts.json` xác nhận hai test, health harness, `late_warm.js`, `js/assets.js`, manifest horizon và runner giống base từng byte. Không chạy cả suite hoặc test ngoài khu vực được giao.

## Thay đổi và nghiệm thu

- `docs/CIFIX53_REPORT.md:1`: kết quả hai lượt, lỗi HTTP T3 của CI, lỗi cache T3 của lượt xác nhận, giới hạn crash T1 và điều kiện đầu vào CI.
- `KNOWLEDGE.md:1`, `:2446` (mục 10): kết quả tái hiện cùng bẫy không coi crash là OOM/timeout thuần túy hoặc coi input hộp là input CI.

Đã chạy plan bộ chọn:

```sh
node /work/attach/primer/test_select.mjs --base f9f67afc5c13773b5e6de2d52595c8db62b2db30 --json --no-cache
```

Exit **0**, chọn **25/1510 tệp**, `full:false`, do scanner đọc KNOWLEDGE/báo cáo (`selector-plan.json`, `selector-plan.log`). Không chạy 25 tệp ngoài hai đích: CIFIX53 mục 4 giới hạn vào các tệp đích và khu vực mã sửa; không có mã sửa trong lượt này. Đây chỉ là plan, không có dòng `TEST_SELECT pass=…` và không tính 25 tệp là đã chạy. `git diff --check` đạt.

Sau commit báo cáo ban đầu `1df7be1`, đã chạy:

```sh
node /work/attach/primer/accept_check.mjs --tag CIFIX53 --out /work/evidence/cifix53/acceptance.json
```

Exit **0**, `ACCEPT_SUMMARY ok=1 status=NO-GO fails=-`, `uncommitted=0`. Checker không chạy selector vì báo cáo NO-GO (`tests:null`), nên kết quả này là kiểm tra bàn giao, không chứng nhận test xanh. Commit tiếp theo ghi đầy đủ lượt xác nhận đỏ T3 và cập nhật kiến thức; kiểm lại cùng checker ở `acceptance-final.json` sau commit cuối.

Chỉ thay tài liệu; không refactor, đổi asset/ASSETS_SHA, dependency, tools/ai hoặc runner. Không tạo tác tử con, cài gói, push/deploy. Hai tệp đã xanh phải được giữ nguyên theo mục 1; không làm yếu gate để tạo kết quả CI giả.

STATUS: NO-GO: CI thiếu horizon ghim; crash T1 chưa rõ nguyên nhân; T3 xác nhận lỗi cache index
