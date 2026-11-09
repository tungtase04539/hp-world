# CIFIX10 — kiểm tra lại hồi quy health trên base hiện tại

`tests/gfx_xb2c_health.test.mjs` **đã xanh trên f47232acf045871e4b34cc01593807f2ed180f21**: **3 đạt / 0 hỏng / 0 skip**, exit 0, toàn lệnh hoàn tất trong **556,6 giây**, dưới giới hạn CI 900 giây. Theo mục 1 của nhiệm vụ, giữ nguyên mã chạy, probe và test.

## Đối chiếu nguyên nhân và giới hạn bằng chứng

Đã đọc primer trước tiên, CLAUDE.md, phần XB2c/nhật ký KNOWLEDGE.md, toàn bộ `docs/CIFIX7_REPORT.md` gồm CIFIX7F, `orig_spec.md`, `failures.txt`, log CI và `culprit.diff` đính kèm. Không tìm merge thủ phạm bằng Git hoặc dựng lại tổ tiên noibo.

`culprit.diff:388` thêm bài **world** với timeout nội bộ 2.400.000 ms; `:529` thêm chờ renderer tới 900.000 ms; `:572`–`:579` cho T1/T3 đi qua cold boot, Start, streaming rồi reload cùng origin/context. Trước đó bài module-worker/cache không dựng world. Đây là đường kiểm tra mới mà log CI bị dừng ở 900 giây: hai bài đầu đã đạt, bài world chưa trả kết quả. Yêu cầu gốc mục 3 đòi “second load AFTER streaming at least one lod0 cell … has hits > 0 and 0 worker/cache timeouts, on T1 and T3”; không được bỏ đường world này.

CIFIX7/CIFIX7F đã sửa predicate async, cache RPC trên worker, thứ tự queue, tính hợp lệ packet và fixture persistence. Các thay đổi đó có trong mã hiện tại; không lặp lại cách sửa cũ. Lượt CIFIX10 trên nguyên trạng base đã hoàn tất đúng đường kiểm tra được yêu cầu, kể cả reload T3. **Không tái hiện timeout của CI**, nên không có bằng chứng để quy lần quá 900 giây cho một thao tác IDB, worker hoặc giai đoạn boot cụ thể. Log CI chỉ có hai kết quả đầu, không có snapshot world. Không nhận một timeout toàn tệp là timeout cache 1500 ms; cũng không nhận lần đạt hiện tại là chứng minh đã sửa mọi điều kiện từng làm CI chậm.

Hộp hiện tại có Node 24.21.0, Chromium 156.0.8078.73, playwright-core 1.48.2, SwiftShader và 100 GLB lite ngoài Git. CI đính kèm không kê đầy đủ input asset; không suy đoán thiếu asset là nguyên nhân. Không có lịch sử noibo để gán lần xanh này cho một commit sửa cụ thể.

## Kết quả trước/sau

Lệnh duy nhất chạy test, từ gốc repo:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/gfx_xb2c_health.test.mjs
```

Biến `XB2CHF_HEALTH_OUT=/work/evidence/cifix10/health-before` chỉ giữ JSON của probe. Wrapper có cutoff 905 giây; lệnh tự kết thúc exit 0 trước cutoff. Không thay timeout, kỳ vọng hay cờ của lệnh test. Chỉ một Chromium; không chạy test khác đồng thời.

| Lượt | Đạt | Hỏng | Skip | Kết quả |
|---|---:|---:|---:|---|
| CI đính kèm tại `0f15038` | 2 đã in | chưa có tổng kết | chưa có tổng kết | Bài world chưa xong, bị giết sau 899.948 ms |
| Trước sửa, base `f47232a` hiện tại | 3 | 0 | 0 | Exit 0; 556.496,96 ms theo runner; 556,60 s theo wrapper |
| Sau bàn giao | 3 | 0 | 0 | Cùng byte mã/test đã đo; chỉ thêm tài liệu, không chạy lặp |

Bài world mất 549.345,82 ms. Mỗi profile đã vào solo, title đóng, ô LOD0 đích khác boot `0,0` và còn resident sau sáu render thật:

| Profile/lượt | Hit / miss | Cache op lớn nhất | Cache error / worker timeout / GL upload error | Ô đích |
|---|---:|---:|---|---|
| T1 cold | 0 / 8 | 31,1 ms | 0 / 0 / 0 | `1,-6` |
| T1 reload | 7 / 5 | 96,7 ms | 0 / 0 / 0 | `1,-6` |
| T3 cold | 0 / 5 | 980,4 ms | 0 / 0 / 0 | `0,-6` |
| T3 reload | 5 / 6 | 1030,8 ms | 0 / 0 / 0 | `0,-6` |

Bài module-worker/cache đạt T1/T3, mỗi reload 3 hit, packet byte-exact, giữ ca chặn main thread 1750 ms và 0 cache/worker timeout. Cả module/world đều 0 page error, 0 console error, 0 HTTP error, 0 resource failure bất ngờ. World ghi hai request âm thanh `net::ERR_ABORTED` khi reload; giữ nguyên URL trong JSON và phân loại theo probe hiện hữu, không sửa bộ lọc. Hai URL là `/assets/audio/ambience/ambience-street.ogg` và `/assets/audio/ambience/ambience-bicycle-bell.ogg`, kèm nguyên query hash trong evidence.

Giữ override CPU đã có từ CIFIX7: MSAA=0 và giữ rAF khi streaming rồi resume để render thật. Đây là bằng chứng chức năng; không suy FPS/hiệu năng GPU hoặc chất lượng hình ảnh. Deadline cache 1500 ms / worker 30000 ms, cap LRU và asset/ASSETS_SHA giữ nguyên.

## Thay đổi và bằng chứng

- `docs/CIFIX10_REPORT.md:1`: báo cáo lần chạy trên base hiện tại và quyết định không sửa tệp đã xanh.
- `KNOWLEDGE.md:2345`, `:13337`: ghi lần xanh cùng bẫy phân biệt watchdog toàn tệp với deadline cache/worker.
- **Test đổi: không có. Mã chạy/probe đổi: không có.** Không thêm test, skip/todo, không nới ngưỡng hay đổi kỳ vọng; không có khu vực mã sửa cần chạy thêm test. Không chạy cả bộ, không đổi asset/package/tools/ai, không push/deploy.

Bằng chứng ở `/work/evidence/cifix10/`: `health-before.tap` (toàn output runner), `health-before-result.json` (lệnh/exit/thời gian), `health-before/health.json`, `health-before/world/health.json`, `health-before-summary.json`, `environment.json` (renderer/input/hash nguồn) và `unchanged-code.json` (mọi nguồn đã kiểm giữ nguyên byte). Các `baseline-inspect-*.json` lấy trạng thái từ Playwright Page đang chạy qua Node inspector; không mở browser thứ hai, không điều khiển trạng thái game. Log ghi rõ thời điểm attach/detach inspector. Lượt này chứng minh tệp đã xanh trên base được giao, không thay thế kết quả timeout lịch sử bằng kết luận nguyên nhân chưa được tái hiện.

Selector chỉ lập kế hoạch cho hai đường dẫn tài liệu: **11/1225 tệp, full=false** (`selector-plan.json`), đều ngoài bài health được giao. Theo mục 4 của nhiệm vụ, không chạy 11 bài đó khi không sửa khu vực mã nào; không có dòng `TEST_SELECT pass=…` vì không chạy selector. Kiểm nghiệm thu sau commit dùng `node /work/attach/primer/accept_check.mjs --tag CIFIX10 --no-tests --out /work/evidence/cifix10/accept.json`; `--no-tests` chỉ tránh chạy thêm các bài ngoài phạm vi, không thay thế hay bỏ lần chạy health 3/3 ở trên. Giữ output nghiệm thu trong `accept.log/json`.

Kết quả nghiệm thu: **`ACCEPT_SUMMARY ok=1 status=GO fails=-`**, 0 thay đổi chưa commit, 0 test thêm skip/todo; cảnh báo duy nhất `tests_skipped` đúng lựa chọn không chạy selector nêu trên. `git diff --check` đạt.

STATUS: GO
