CIFIX24 — sửa census HTTP trên base `8e89b2df1a3b9fc1e2c32cae419f731eddbb0f7d` (Node 24.21.0, hp-box, không cài phụ thuộc).

Tệp `server/test/nx102_route_census.test.js` vẫn đỏ khi chạy đúng lệnh CI trên base hiện tại. Hai route thiếu trong nhật ký CI lịch sử đã có inventory và adapter trên base; lỗi còn tái hiện là burst bị giãn trước limiter và bài census vượt timeout 90 giây. Không ghi “đã xanh” cho toàn tệp khi lượt tái hiện vẫn hỏng.

Đối chiếu `/work/attach/CIFIX24-in/culprit.diff`: NXYb thêm census, bảng phân loại và adapter nhưng chỉ có GET/POST `/v1/services`, chưa có POST `/v1/services/photo/work` và `/v1/services/tour/work`. `reconcile` cố ý trả `unclassified_route`; census bỏ toàn bộ probe của mode `on`, gây lỗi dây chuyền ở strict-empty và các negative control. Đặc tả NXYb mục 2 yêu cầu “a new/unclassified route, missing/duplicate adapter or setup failure is a hard coverage error, never allowlisted”, nên không được tắt kiểm tra coverage hay thêm các lỗi này vào baseline. Base hiện tại đã khắc phục tại `server/test/fixtures/nx102/routes.json:174`, `:176` và `adapters.json:145`, `:147`; `docs/NX93_REPORT.md:109` ghi nhận phần NXWcFccF. CIFIX24 giữ nguyên các fixture đó; không tìm/dựng lại tổ tiên git.

Trong mã census do NXYb thêm, `Promise.allSettled(fetch(...))` chỉ tạo HTTP đồng thời. Xác thực JWT/đọc trạng thái trước limiter vẫn có thể hoàn thành rải rác, cho token bucket thật thời gian nạp lại. Lượt base thu được 304 route, 244 control, 1.464 probe và **0 coverage error**, nhưng có bốn `burst_not_limited` mới: GET `/v1/economy` ở cả hai mode, GET `/v1/rare_items/sync` và GET `/v1/shop4` khi V2 bật. Các response ghi nhận limiter thật chưa từ chối; quota lần lượt là 40/12/15 và harness đã gửi đúng 42/14/17 request. Đây là cách phát burst của harness không bảo đảm admission đồng thời. Ca tiêm xác thực nối tiếp 30 ms/request tái hiện chính xác lỗi này trước khi sửa harness, với lỗi assertion dự kiến thay vì lỗi môi trường/import.

Thay đổi:

- `server/scripts/route_census.mjs:30`, `:41`: barrier riêng từng nhóm GET chờ lần xác thực thật đầu tiên của mỗi request; giữ nguyên kết quả JWT/status rồi cho nhóm đi tiếp. Hook auth được phục hồi khi dừng server.
- `server/scripts/route_census.mjs:475`, `:510`, `:570`: gắn barrier với trace HTTP; response kết thúc trước auth hoặc request bị hủy vẫn báo hoàn tất để giải phóng nhóm. Vẫn gửi đúng `burst+2`, dùng IP/bucket/limiter và clock thật, quan sát response thật.
- `server/scripts/route_census.mjs:235`: tạo nguyên ba hàng account/character/identity bằng một câu CTE thay ba lượt DB, giảm chi phí fixture để giữ timeout hiện có. Ngân sách U18 vẫn được seed trước lần đọc playtime đầu tiên.
- `server/test/nx102_route_census.test.js:237`, `:248`, `:287`: bổ sung hai route tiêm và assertion cho auth chậm trước limiter, cùng limiter dùng sai khóa mỗi request. Không thay hoặc bỏ assertion cũ, không đổi timeout/kỳ vọng cũ, không thêm skip/todo. Mapping method/limiter của năm route tiêm cũ giữ nguyên.
- `KNOWLEDGE.md:1` và mục 10: lưu nguyên nhân, cách tránh và bẫy selector đọc PNG fixture tạm trong khi census còn chạy.

Không dùng ngoại lệ “test sai” để đổi kỳ vọng. Hai đối chứng mới thực thi mục 4 của đặc tả NXYb: “Derive the actual account/IP bucket and burst from code. At most burst+2 requests”. Trước sửa, route auth chậm bị báo gap; sau sửa phải quan sát 429 `rate_limited` từ đúng `platformRead`/account. Route sai khóa vẫn phải là `burst_not_limited`, với bucket `other`. Các kiểm tra lỗi coverage, control người lớn, deleted/banned, U18, side effect, rollback và gap ratchet cũ giữ nguyên. Không đổi `gaps.json`, quota hay bất kỳ `server/src/**` nào.

Các lệnh test chạy ở `server/` (biến `NX102_EVIDENCE_DIR` chỉ lưu JSON bằng hook sẵn có, stdout/stderr được tee ra thư mục bằng chứng):

```sh
node --test --test-concurrency=1 test/nx102_route_census.test.js
node --test --test-concurrency=1 --test-name-pattern='injected auth gaps' test/nx102_route_census.test.js
```

| Lượt | Đạt | Hỏng | Hủy do timeout | Skip | Exit | Thời gian |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| CI đính kèm, 4085b61 (10 test, tham chiếu lịch sử) | 4 | 6 | 0 | 0 | 1 | 86,500 s |
| Base hiện tại, nguyên tệp 11 test | 9 | 1 | 1 | 0 | 1 | 245,864 s |
| Đối chứng mới trên harness chưa sửa, lọc đúng ca tiêm | 0 | 1 | 0 | 0 | 1 | 53,816 s |
| Đối chứng mới sau sửa, cùng bộ lọc | 1 | 0 | 0 | 0 | 0 | 49,472 s |
| Sau sửa, đúng lệnh CI nguyên tệp | 11 | 0 | 0 | 0 | 0 | 181,283 s |

Lượt base: census chính bị hủy ở 90 giây, rồi assertion strict-empty/resolution hỏng vì bốn gap mới. Hai lượt lọc chỉ thực thi một test (Node 24 không tính các test không khớp vào skipped). Bằng chứng: `/work/evidence/CIFIX24/before-test.log`, `before-summary.json`, `red-test.log`, `green-focused-test.log`; JSON chi tiết ở các thư mục `before/`, `red/`, `green-focused/`.

Lượt sau sửa kiểm đủ cùng 304 route / 244 control / 1.464 probe, 15 ngoại lệ chính sách, 0 lỗi coverage, 0 gap mới, 196 gap đã biết và 14 gap đã giải quyết. Census chính mất 72,173 giây, dưới timeout 90 giây; nguyên tệp dưới ngân sách 300 giây của NXYb. Feedback image bị banned trả 403, deleted trả 401 ở cả hai mode, không ghi ảnh. `after-test.log`, `after-summary.json` và `after/test-production-census.json.gz` lưu bằng chứng. `verification.json` xác nhận 91 dòng assertion cũ còn nguyên, mọi timeout không đổi và SHA-256 baseline trước/sau cùng là `5719f76bda5402c7dd086ecb76584ffafb7d4ede188d085aba611e02cc4bfcbe`; chỉ bốn khóa gap burst nêu trên biến mất, không xuất hiện khóa mới. JSON lớn đã gzip.

Tại gốc repo, chạy selector sau khi census đã xóa hết fixture tạm:

```sh
node /work/attach/primer/test_select.mjs --base 8e89b2df1a3b9fc1e2c32cae419f731eddbb0f7d --json
node /work/attach/primer/test_select.mjs --base 8e89b2df1a3b9fc1e2c32cae419f731eddbb0f7d --run
```

`selection.json` xác nhận bốn tệp đổi, `full=false`, 32/1.389 tệp được chọn (có các test quét mã/tài liệu/đường dẫn). Exit 0; dòng nguyên văn trong `/work/evidence/CIFIX24/test-select.log`:

```text
TEST_SELECT pass=393 fail=0 files=32 ms=887471 skip=11
```

11 skip gồm một kiểm tra đầu vào ring chưa bật, bốn kiểm tra Pages thiếu Git object của kho asset và sáu kiểm tra riêng host Mac. NX102 đạt đủ 11 test, không skip/cancel; census chính trong lượt selector cũng đạt dưới timeout (85,693 giây). Không chạy toàn bộ suite. Bản JSON selector nháp ghi khi census còn tạo PNG tạm (`selection-draft.json`, 26 tệp) không được dùng để chạy test; bản chốt được tạo sau cleanup.

Kiểm nghiệm thu sau commit từ gốc repo:

```sh
node /work/attach/primer/accept_check.mjs --tag CIFIX24 --spec /in/task.md --report docs/CIFIX24_REPORT.md --no-tests --out /work/evidence/CIFIX24/accept-check.json
```

`--no-tests` tránh chạy lặp lại selector 887 giây vừa đạt trên cùng mã; helper vẫn kiểm tra báo cáo/STATUS, scope, assertion skip/todo, bằng chứng và trạng thái đã commit. Kết quả và cảnh báo `tests_skipped` của riêng helper được giữ ở `accept-check.json` / `accept-check.log`, không phải bỏ qua bất kỳ test NX102 nào. `git diff --check` đạt, chỉ bốn tệp nêu trên thay đổi; không sửa asset/ASSETS_SHA, tools/ai, phụ thuộc, `server/src/**` hay baseline gap; không push/deploy.

STATUS: GO
