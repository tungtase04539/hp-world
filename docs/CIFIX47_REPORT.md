# CIFIX47 — sửa oracle thời gian của test NX176

Base noibo hiện tại trong hộp: `48a917613ddd77530edb1ee068738256bbc5fcb5` (cây sạch trước sửa). Đọc primer trước mọi lệnh khác, đối chiếu `/work/attach/CIFIX47-in/orig_spec.md` và `culprit.diff`; không truy tìm lịch sử noibo. Tệp mới chưa xanh trên base: đúng lệnh CI cho **41 đạt / 12 hỏng / 0 skip**, mã thoát 1. Nhật ký CI đính kèm là **43/10/0**; cả hai cùng lỗi oracle burst/refill, số ca phụ tăng theo thời gian DB thực tế.

Nguyên nhân gốc nằm trong test mới của NX176, không phải thiếu limiter. Áp dụng ngoại lệ sửa test sai của CIFIX47 §3; không đổi mã runtime. Đúng lệnh CI sau sửa: **53 đạt / 0 hỏng / 0 skip**, mã thoát 0. Bằng chứng ngoài Git nằm ở `/work/evidence/cifix47/`.

## Nguyên nhân và căn cứ cho ngoại lệ

**R1 — chính sách đã duyệt.** NX176 TASK 1 (`orig_spec.md:25`) quy định “reads = platformRead [8,40], writes = platformWrite [2,12]” và cho phép “reuse the next larger EXISTING LIMITS entry” khi có caller cần. NX176 đã chọn `[8,40]` cho ordinary jobs4 writes vì flow replay 14 request; ba binding read/ordinary-write/group-write hiện tại đúng các cỡ đã báo cáo. TASK 5 (`:29`) còn ghi “no change to ratelimit.js”.

**R2 — hợp đồng kiểm tra.** NX176 A1 (`orig_spec.md:50`) yêu cầu “final must show HTTP 429 code rate_limited within those burst+2 requests”, nhưng cũng ghi “refill during a sequential POST burst is expected”. TASK 2 (`:26`) yêu cầu từ chối trước DB/engine và “zero side effects (no rows, no bus events, no XP/money)”. A1 giữ GET concurrent sau auth barrier, POST tuần tự, peer độc lập, snapshot và U18.

`server/src/game/ratelimit.js:34` thực thi token bucket đúng: `tokens = min(burst, tokens + dt*rate/1000)`, rồi trừ một token khi nhận request. `take` mặc định dùng `Date.now()`. Nếu không có thêm thời gian, burst+2 từ bucket đầy từ chối đúng hai request; khi có thời gian, kết quả tùy lịch đến. Hai token chỉ mất **250 ms** ở rate 8/s hoặc **1.000 ms** ở rate 2/s. Không thể suy ra “thiếu limiter” từ burst+2 chậm không có 429. `token-bucket-proof.json` gọi trực tiếp hàm production với hai lịch đến: cùng thời điểm chỉ nhận burst; cách nhau `1000/rate` ms thì nhận đủ burst+2 đúng luật.

Trong `culprit.diff`, NX176 vừa thêm limiter vừa thêm toàn bộ test. Vòng POST mới chụp snapshot JSON của 14 bảng giữa từng request; limiter vẫn đo toàn bộ thời gian thực. Trên base hộp, `/v1/jobs4/accept` kéo dài 887,846 ms, `/finish` 782,847 ms (42/42 nhận được); `/port/action` 2.972,047 ms và `/port/cancel` 1.308,830 ms (14/14 nhận được). Đây là lịch đến cho phép refill, không có sai hỏng runtime được chứng minh.

Hai GET `/v1/jobs4` và `/v1/jobs4/port/state` đã nhận **40 business response + 2 HTTP 429 rate_limited ngay trong burst**, nhưng accepted lazy state/transaction mất lần lượt 6.230,167 và 5.630,226 ms. Bucket 40 token đầy lại trong 5 s; các lần snapshot + audit tuần tự sau đó không còn bảo đảm gặp 429. GET service còn có identity DB sau auth barrier, nên hàng rào đầu auth cũng không loại hết thời gian refill.

Do đó câu A1 yêu cầu 429 vô điều kiện trong burst+2 theo wall-clock là oracle phụ thuộc tốc độ máy, mâu thuẫn với refill đúng của R1. CIFIX47 dùng ngoại lệ §3 để sửa lịch thời gian kiểm thử: giữ burst+2, cùng endpoint/body, GET barrier/POST tuần tự và mọi assertion cũ, chỉ loại thời gian HTTP/DB phụ thuộc máy khỏi đồng hồ bucket. Không điều chỉnh rate, burst, công thức refill hoặc tốc độ game để ép số đo của hộp. Không tái tạo ancestor NX176; đối chứng dùng base snapshot đã cấp và hàm production hiện tại.

## Sửa gì

- `server/test/nx176_jobs_limits.test.js:189`: `t.mock.method(Date, 'now', ...)` đọc thời gian chỉ khi trace AsyncLocalStorage của request có `bucketClock`; ngữ cảnh khác dùng hàm thật. Node test tự khôi phục mock sau từng mode. `new Date()`, `app.nowMs()`, timer, thời gian session ride vẫn thật.
- `server/test/nx176_jobs_limits.test.js:225`: gắn clock vào trace HTTP sẵn có; token/identity, handler, PGlite, snapshot, SQL observer và bus vẫn chạy thật.
- `server/test/nx176_jobs_limits.test.js:253`: dùng một thời điểm ổn định cho burst và snapshot audit của mỗi account. Ride giữ hai lần chờ thật 600/500 ms để phân biệt cửa sổ session cũ 10/s; chỉ lần chờ giữa burst cộng **500 ms** rõ ràng vào bucket mới, nên ride có đúng một token refill.
- `server/test/nx176_jobs_limits.test.js:321`: giữ assertion có ít nhất một named 429, thêm số chính xác **2** (ride **1**). Thêm kiểm tại `1000/rate - 1` ms vẫn 429, đúng mốc `1000/rate` ms được nhận một lần với business status/code giống peer, rồi lại 429. Mỗi từ chối bổ sung vẫn so đủ snapshot và không SQL mutation/bus event.
- `KNOWLEDGE.md:1` và §10: ghi bẫy oracle thời gian + cách xác minh đúng.

Đối chiếu `assertions-retained.json`: giữ đủ 54 assertion sites cũ, thêm 10 sites (64 sites sau sửa). Không xóa assertion, đổi code/status nghiệp vụ, skip/TODO hay nới timeout/ngưỡng. Sáu static policy tests, sáu U18 cases, hai eligibility/adult-flow cases giữ nguyên; hai test cha vẫn điều khiển cùng 37 route rows. Test lỗi ở chính harness đã được sửa thay vì đổi luật runtime đã duyệt.

## Chứng minh từng test thay đổi

Cột “429 CI / trước sửa” là số quan sát, không phải kỳ vọng được giữ lại. Kỳ vọng cũ của **mọi hàng** là `>=1 429` bất kể thời gian thực, cộng GET phải tìm được isolated 429 trong tối đa burst+2 lần audit có snapshot. Kỳ vọng mới vẫn giữ cả hai assertion, đặt lịch bucket rõ ràng và **thêm** số chính xác cùng refill boundary. R1 quyết định kích thước/tốc độ; R2 quyết định burst+2, isolation và không tác dụng phụ. Đây là giá trị cũ → mới và lý do tương ứng cho từng subtest, gồm cả những ca vốn xanh nhưng dùng chung harness:

| Ca `burst+2; peer and effects` | `[rate,burst]` | 429 CI / trước sửa | Kỳ vọng mới | Căn cứ |
| --- | --- | --- | --- | --- |
| `off GET /v1/jobs3` | `[8,40]` | 2 / 2 | 2 429; refill 125 ms | R1/R2 |
| `off GET /v1/quest3/catalog` | `[8,40]` | 2 / 2 | 2 429; refill 125 ms | R1/R2 |
| `off GET /v1/quest3/state` | `[8,40]` | 2 / 2 | 2 429; refill 125 ms | R1/R2 |
| `off POST /v1/jobs3/accept` | `[2,12]` | 2 / 2 | 2 429; refill 500 ms | R1/R2 |
| `off POST /v1/jobs3/finish` | `[2,12]` | 2 / 2 | 2 429; refill 500 ms | R1/R2 |
| `off POST /v1/jobs3/work` | `[2,12]` | 2 / 2 | 2 429; refill 500 ms | R1/R2 |
| `off POST /v1/quest3/ride` | `[2,12]` | 1 / 1 | 1 429; refill 500 ms | R1/R2; ride +500 ms |
| `on GET /v1/jobs3` | `[8,40]` | 2 / 2 | 2 429; refill 125 ms | R1/R2 |
| `on GET /v1/jobs4` | `[8,40]` | 2 / 2 | 2 429; refill 125 ms | R1/R2 |
| `on GET /v1/jobs4/port/state` | `[8,40]` | 2 / 2 | 2 429; refill 125 ms | R1/R2 |
| `on GET /v1/jobs4/service/state` | `[8,40]` | 2 / 0 | 2 429; refill 125 ms | R1/R2 |
| `on GET /v1/jobs4/service/tour/state` | `[8,40]` | 2 / 1 | 2 429; refill 125 ms | R1/R2 |
| `on GET /v1/quest3/catalog` | `[8,40]` | 2 / 2 | 2 429; refill 125 ms | R1/R2 |
| `on GET /v1/quest3/state` | `[8,40]` | 2 / 2 | 2 429; refill 125 ms | R1/R2 |
| `on POST /v1/jobs3/accept` | `[2,12]` | 2 / 2 | 2 429; refill 500 ms | R1/R2 |
| `on POST /v1/jobs3/finish` | `[2,12]` | 2 / 2 | 2 429; refill 500 ms | R1/R2 |
| `on POST /v1/jobs3/work` | `[2,12]` | 2 / 2 | 2 429; refill 500 ms | R1/R2 |
| `on POST /v1/jobs4/accept` | `[8,40]` | 0 / 0 | 2 429; refill 125 ms | R1/R2 |
| `on POST /v1/jobs4/finish` | `[8,40]` | 0 / 0 | 2 429; refill 125 ms | R1/R2 |
| `on POST /v1/jobs4/group/create` | `[2,12]` | 2 / 2 | 2 429; refill 500 ms | R1/R2 |
| `on POST /v1/jobs4/group/join` | `[2,12]` | 2 / 2 | 2 429; refill 500 ms | R1/R2 |
| `on POST /v1/jobs4/group/leave` | `[2,12]` | 2 / 2 | 2 429; refill 500 ms | R1/R2 |
| `on POST /v1/jobs4/group/start` | `[2,12]` | 2 / 2 | 2 429; refill 500 ms | R1/R2 |
| `on POST /v1/jobs4/port/action` | `[2,12]` | 0 / 0 | 2 429; refill 500 ms | R1/R2 |
| `on POST /v1/jobs4/port/cancel` | `[2,12]` | 0 / 0 | 2 429; refill 500 ms | R1/R2 |
| `on POST /v1/jobs4/port/create` | `[2,12]` | 2 / 2 | 2 429; refill 500 ms | R1/R2 |
| `on POST /v1/jobs4/port/join` | `[2,12]` | 1 / 0 | 2 429; refill 500 ms | R1/R2 |
| `on POST /v1/jobs4/port/leave` | `[2,12]` | 0 / 0 | 2 429; refill 500 ms | R1/R2 |
| `on POST /v1/jobs4/port/start` | `[2,12]` | 0 / 0 | 2 429; refill 500 ms | R1/R2 |
| `on POST /v1/jobs4/port/submit` | `[2,12]` | 0 / 0 | 2 429; refill 500 ms | R1/R2 |
| `on POST /v1/jobs4/service/tour/cancel` | `[2,12]` | 2 / 2 | 2 429; refill 500 ms | R1/R2 |
| `on POST /v1/jobs4/service/tour/create` | `[2,12]` | 2 / 2 | 2 429; refill 500 ms | R1/R2 |
| `on POST /v1/jobs4/service/tour/join` | `[2,12]` | 2 / 2 | 2 429; refill 500 ms | R1/R2 |
| `on POST /v1/jobs4/service/tour/leave` | `[2,12]` | 2 / 2 | 2 429; refill 500 ms | R1/R2 |
| `on POST /v1/jobs4/service/tour/start` | `[2,12]` | 2 / 2 | 2 429; refill 500 ms | R1/R2 |
| `on POST /v1/jobs4/service/tour/submit` | `[2,12]` | 2 / 2 | 2 429; refill 500 ms | R1/R2 |
| `on POST /v1/quest3/ride` | `[2,12]` | 1 / 1 | 1 429; refill 500 ms | R1/R2; ride +500 ms |

Cả 37 hàng sau sửa đều đạt; đủ **72 named 429 trong 854 request burst**, **37/37** lần kiểm refill boundary. SQL mutation và bus event của các refusal gốc đều bằng **0**. Các response business đầu vào/peer giữ nguyên. Số cụ thể, thời gian thô và status/code nằm trong `before-routes.json`, `ci-routes.json`, `after-routes.json`; không chứa token hoặc thông tin người chơi thật.

## Kiểm thử và kết quả

| Lệnh (từ gốc repo trừ khi ghi rõ) | Trước sửa | Sau sửa / chứng cứ |
| --- | --- | --- |
| `cd server && node --test --test-concurrency=1 test/nx176_jobs_limits.test.js` | Exit 1; 53 tests, **41/12/0** đạt/hỏng/skip | Exit 0; 53 tests, **53/0/0**; `before.tap`, `after.log` |
| `node --check server/test/nx176_jobs_limits.test.js` | — | Exit 0 |
| `node /work/attach/primer/test_select.mjs --base 48a917613ddd77530edb1ee068738256bbc5fcb5 --json --no-cache` | — | `full=false`, **37/1460** tệp sau khi thêm knowledge/report; `selection-final.json` (ban đầu chỉ test: 34 tệp); không chạy toàn bộ suite |
| `cd server && node --test --test-concurrency=1 test/nx102_route_census.test.js` | Không phải tệp CI CIFIX47 bị đỏ | Lượt đầu exit 1: 10 đạt / 0 hỏng / 1 cancelled / 0 skip do timeout 90 s ở production discovery; census thực tế hoàn tất 0 coverage errors, 0 new gaps, 37 resolved. Chạy lại riêng cũng exit 1, **10 đạt / 0 hỏng / 1 cancelled / 0 skip**, cùng timeout 90 s; `census.log`, `census-serial.log` |
| `node /work/evidence/cifix47/run-mutations.mjs` | — | Exit 0; **3/3** negative controls bị bắt đúng; xem bảng dưới |
| `node /work/attach/primer/accept_check.mjs --tag CIFIX47 --out /work/evidence/cifix47/acceptance.json` | — | Exit 0; GO, 0 lỗi mới; selector **607/17/11**, ba tệp hỏng đều tái hiện trên base |

Ba negative controls chỉ biến đổi source khi nạp trong **bộ nhớ tiến trình con** (`mutation-hook.mjs`), tệp repo/dependency giữ nguyên. Cùng 53 test, không lọc hoặc skip:

| Đối chứng | Đạt/hỏng/skip | Phát hiện đúng |
| --- | --- | --- |
| Bỏ guard `jobs4WriteLimiter.take` ở accept/finish | 50/3/0, exit 1 | Hai leaf cases báo `missing named account limiter in 42 requests`, cộng test cha |
| Bỏ phép cộng token khi refill | 14/39/0, exit 1 | 37 leaf cases và hai test cha đỏ; boundary không nhận token đúng hạn (ride còn bắt số token sai) |
| Ghi tăng `accounts.play_seconds` ngay trước 429 | 50/3/0, exit 1 | Hai leaf cases bắt snapshot POST thay đổi, cộng test cha |

`node /work/evidence/cifix47/run-mutations.mjs` exit 0 xác nhận cả ba mutation bị bắt bằng đúng lý do, không phải lỗi setup. Số thô và ba log tại `mutation-summary.json`, `mutation-*.log`. Census NX102 là kiểm tra bổ sung của khu vực jobs, không phải tệp hồi quy được giao. Lượt đầu chạy cùng mutation và lượt chạy riêng đều chỉ cancelled ca production discovery vì deadline 90 s; toàn bộ census phía dưới vẫn hoàn tất với **309 routes / 249 controls / 1494 probes / 0 coverage errors / 0 new gaps / 37 resolved**. Không sửa timeout hay test census để đổi kết quả. `runtime-unchanged.json` xác nhận 10/10 tệp runtime/census/fixtures so với base vẫn giống byte; test NX176 không được census import, và mock chỉ sống trong tiến trình test riêng. Vì vậy timeout này không được quy thành hồi quy do bản vá và không nằm trong yêu cầu làm xanh của CIFIX47.

Nghiệm thu theo primer đã chạy sau commit `f4ad193` bằng đúng lệnh:

```sh
node /work/attach/primer/accept_check.mjs --tag CIFIX47 --out /work/evidence/cifix47/acceptance.json
```

Exit **0**, `ACCEPT_SUMMARY ok=1 status=GO fails=-`; không thêm todo/skip, không có thay đổi chưa commit và không có tệp test mới hỏng. Checker gọi selector với base `48a917613ddd77530edb1ee068738256bbc5fcb5`, `--run`; **37/1460 tệp, full=false**. Literal tổng kết:

```text
TEST_SELECT pass=607 fail=17 files=37 ms=1021209 skip=11
```

Selector exit 1 do **17 failures trong 3 tệp**. Checker tự chạy lại từng tệp trên base snapshot, cả ba vẫn hỏng, kết luận **new=[]**, **unknown=[]**, chỉ cảnh báo `tests_preexisting`:

- `server/test/nx110_ownership.test.js`.
- `server/test/nx152_workers.test.js`.
- `tests/qa/nx153_telemetry.test.mjs`.

Đây là lỗi có sẵn ngoài phạm vi CIFIX47; không sửa các test này. 11 skip thuộc các test có sẵn do selector chọn; tệp NX176 được giao vẫn **53/0/0**, không skip/TODO/cancelled. Chi tiết kết luận, danh sách và base-rerun nằm trong `acceptance.json`, literal tổng kết trong `TEST_SELECT.txt`, output checker trong `acceptance.log`. Không chạy full suite, browser/GPU hay smoke toàn game cho sửa test server này.

## Phạm vi và bàn giao

Chỉ sửa test NX176, KNOWLEDGE.md và báo cáo CIFIX47. Không sửa runtime, test khác, asset/ASSETS_SHA, migrations, dependency, công cụ AI, tệp cấu hình bị cấm hoặc symlink; không cài gói, spawn agent, push/deploy. Bằng chứng và tiến độ được lưu dần ngoài repo, không in/commit khóa.

STATUS: GO
