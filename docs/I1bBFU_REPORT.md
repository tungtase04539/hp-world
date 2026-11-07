# I1bBFU — 07/11/2026

Follow-up server trên snapshot noibo `968c8d2` của hộp (lịch sử đã làm phẳng).
Đọc `/work/attach/primer/PROJECT_PRIMER.md` trước mọi thao tác khác. Các tiền
điều kiện đều có; ba chỗ `Math.ceil(Math.max(o.minDurationS...))` và boot
`features:FEATURES` của reviewer được giữ nguyên. Node v24.21.0, PGlite và ws
có sẵn. Không Chromium, asset, migration, dependency, push hay sửa producer.

| Việc | Kết quả | Lệnh và output |
| --- | --- | --- |
| T1 | DONE | `cd server && node --test --test-concurrency=1 test/jobs4_service_flag.test.js`: **8 pass, 0 fail, 0 skip** (`t1_final.tap`). Boot ở trong try/finally; có app thì luôn stop. |
| T2 | DONE | `cd server && node --test --test-concurrency=1 test/i1b_http.test.js`: **12 pass, 0 fail, 0 skip** (`t2_final.tap`). Fresh direct137 / composed138, **+1 <= 2**; params của cả20 nghề tới makeTask khớp từng byte JSON với G19 thật. |
| T3 | DONE (refusal/test/handoff) | `cd server && node --test --test-concurrency=1 test/i1b_providers.test.js`: **2 pass, 0 fail, 0 skip** (`t3_final.tap`, đã chạy lại trên diff cuối). G8 counter thật trả quality1.25 và có wage; G11 từ chối `food_shift_already_paid` status409, không đổi ledger/order/needs/log/passive/till qua lần đầu và replay. |
| T4 | DONE (tái chạy và ghi lỗi kế thừa); pin chưa sửa | Hai lệnh độc lập bên dưới: G4a **3 pass/1 fail**, I1c **5 pass/1 fail**; cùng hai assertion đỏ trên snapshot gốc. |

T2 thêm regression trước khi sửa runtime. Lệnh
`cd server && node --test --test-concurrency=1 --test-name-pattern='fresh HTTP offers|inputs remain local' test/i1b_http.test.js`
trên implementation gốc cho **1 pass/1 fail**, diagnostic
`{"direct":137,"integrated":297,"added":160}` (`t2_base_red.tap`). Hai fixture
HTTP dùng cùng20 plugin thật, G5 policies, G6/G16 card source, handler G2, account
và DB đã seed XP nhưng chưa có offer. Direct chỉ bỏ lớp talent của I1. Bộ đếm
bắt cả DB methods và methods của q; không tính setup/expected-value reads.

Runtime dùng AsyncLocalStorage hiện có: `WeakMap(q) → account → {read view,
Map(jobId,params promise)}` chỉ tồn tại trong `context.run`. Một SQL statement
đọc tám tập dữ liệu G19; view chỉ nhận đúng tám SELECT đã công bố. G19 vẫn tự
tạo snapshot và gọi params theo `{jobId}` thật cho từng nghề. SQL lạ/tài khoản
khác chuyển thẳng về q; ngoài request scope dùng q trực tiếp. Không đổi q gốc,
không đọc app.db bên trong q, không cache theo TTL hay qua request/transaction.
Sort node/milestone ở SQL; giữ day/season/window của từng lời gọi G19, không
đóng băng đồng hồ. History bonus chỉ lấy từ trước khi G19 lấy mẫu thời gian
trừ15s, rồi G19 áp dụng đúng giới hạn trên/dưới của mình. Các trường snapshot
khác vẫn lấy từ dữ liệu của producer. Đọc cards G6 giữ cách gọi cũ.

Các ca mới còn kiểm rollback, thay đổi talent giữa request, cùng q qua hai
request scope, nhiều q trong một scope và hai account. Snapshot G19 đầy đủ có
account revision, nodes, unlocks, daily, respec, rank floor, bonus hiện tại và
bonus tương lai, free respec đã dùng được so với G19 không qua view; chỉ
`serverNow` tự chạy giữa hai lần đọc được bỏ khi so. Cache offer không đọc G19.
View phụ thuộc các SELECT G19 hiện tại: thay đổi upstream sẽ chuyển về q và có
thể làm gate ngân sách đỏ; không giả dữ liệu trung tính để che khác biệt.

T3 kiểm `rg -n -i 'unpaid|order seam' server/src/game/shop4*.js docs`: không có
factory/seam G8 đã công bố; các hit liên quan là ghi chú gap I1b, không phải
API. Không nối một API tự đặt tên. Mục “Known gaps / handoff” của
`docs/v2/I1_SERVER.md` nêu **G8_UNPAID_CUSTOMER_ORDER**, evidence chưa trả lương
cần có, và đúng lời gọi `food.counter.serveCustomer({...})` / G10
`needs.consumeTx(...)` sau seam đó. Cũng ghi ride1.25 cần scorer G5, G6 cần
repair/photo/tour factory, và production transport cần geometry/access/accepted
observation. Các mã xe_om/taxi `initial_observation_required`, giao_hang
`initial_context_required` tại spawn được dẫn từ probe `production_offers.json`
của I1b mà task cung cấp; artifact cũ không được gắn trong hộp follow-up này.
Positive eat +20% và ride1.25 vẫn là handoff upstream, không được nhận là đạt.

Hai lệnh T4:

```sh
node --test --test-concurrency=1 tests/v2/g4a_isolation.test.mjs
node --test --test-concurrency=1 tests/v2/i1c_qa.test.mjs
```

Output giữ trong `g4a_final.tap`, `i1c_final.tap` (thêm
`--test-reporter=tap` chỉ đổi định dạng). Assertion đỏ tương ứng:

```text
not ok 2 - G4a I1 incoming imports remain outside the actual offGraph
# tests 4; pass 3; fail 1; skipped 0
not ok 2 - I1c actual off graph proves helper/IIFE guards and all four pinned computed closures
# tests 6; pass 5; fail 1; skipped 0
```

Baseline trước khi sửa có cùng hai tên lỗi (`base_isolation.tap`, 8 pass/2 fail).
Pin `js/lm/index.js` mong
`97d0156272cb6166ffac45e03ec7294fddd9d5a324253fd3d30f1e8f82e3e0de`,
source gốc và candidate cùng
`cc566e6071eb233cae95e59eee7d5b5292fb111b072740ac00043238df6c638a`.
Graph fail-closed thấy computed import ở `js/lm/index.js` và `js/lm/idle_build.js`,
nên actual offGraph gồm12 food modules. Không đổi pin/helper hoặc assertion.
`protected_hashes.json` đối chiếu thêm API jobs4, API/G19 modules và G8 nguyên byte.

Các gate nghiệm thu:

```sh
cd server && node --test --test-concurrency=1 test/i1b_*.test.js test/jobs4_*.test.js test/i1a_*.test.js
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1b_*.test.mjs
```

- Server: **PASS 189/189**, 0 fail/skip (`server_final.tap`) bằng đúng lệnh acceptance; toàn bộ `i1b_*`, `jobs4_*`, `i1a_*` đều xanh.
- Client: **2/2**, 0 fail/skip (`client_final.tap`).
- Flag-off: **PASS** cả V2 unset và0; hai BASE và candidate đều **116 routes,
  5 admin, 51 timers, 19 subscriptions**. `node /work/evidence/i1bbfu/off_run.mjs`
  và `node /work/evidence/i1bbfu/off_compare.mjs` thoát0, `off_comparison.json`
  có `pass:true` cho cả hai mode; body HTTP và event/request bytes khớp.

Phương pháp off của hộp: một feature quan sát được prepend vào FEATURES, ghi
routes/admin, mọi timer và subscription, real HTTP và gateway HELLO/READY +
PING/CAPS authenticated. Chạy hai BASE từ tracked snapshot trong
`/work/i1bbfu-base`, rồi candidate bằng cùng `off_review.mjs`. Account ID,
character và allocator `sessions.world.nextNetId` được seed trước admission;
không sửa producer hay chuẩn hóa gameplay. Chỉ hai PONG serverTime float64
(bytes5..12 của `/frames/0`, `/frames/1`) được phép bỏ khi cả hai BASE chứng minh
khác nhau. Toàn bộ inventory, HTTP body và các byte request/event còn lại so
nguyên vẹn. `off_run.mjs`, `off_compare.mjs`, raw `off_*.json` và kết quả
`off_comparison.json` nằm cùng evidence. Probe unseeded ban đầu cũng giữ riêng;
LOOK có random netId nên sửa fixture thành seed trước admission và chạy lại.

Bằng chứng: `/work/evidence/i1bbfu/` (ghi dần từ đầu lượt). Không có benchmark
GPU/throughput hay chứng minh khóa PostgreSQL đồng thời từ PGlite. Chỉ sửa các
tệp allowlist; giữ mọi assertion cũ và năm export yêu cầu. `KNOWLEDGE.md` chỉ
append ở EOF. Chưa public/deploy/push.

I1b tổng thể vẫn PARTIAL vì các handoff upstream và frozen I1c pin; follow-up
không chứng nhận positive eat premium, ride1.25 hay public activation.

Cập nhật sau gộp: hai đỏ kế thừa ở T4 (G4a 3/4, I1c 5/6) chỉ đúng với snapshot gốc của box; I1fB (9dd00e44) đã làm mới ghim offGraph nên `tests/v2/g4a_isolation.test.mjs` và `tests/v2/i1c_qa.test.mjs` xanh trên noibo.

STATUS: DONE — phạm vi I1bBFU T1–T4 đã xử lý; T4 inherited red đã ghi đúng yêu cầu, pin/helper giữ nguyên.
