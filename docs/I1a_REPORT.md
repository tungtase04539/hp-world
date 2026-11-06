# I1a — server coordinator, economy, wage cap and pure weather

> Cập nhật I1aFU (06/11/2026): bốn fixture đã sửa; query idle/accrue/collect
> còn 5/11/15 (mức thêm -4/+2/+2 so G9). Client 8/8, server 91/93 chỉ còn
> cặp G11 amount=0 cũ; off comparison đạt. Chi tiết ở mục I1aFU cuối tệp.
> Các số liệu I1a gốc bên dưới được giữ làm lịch sử.

Ngày 06/11/2026; hộp Linux, Node 24.21.0, PGlite thật, deps có sẵn. BASE trong
hộp: `fda582ecd2afc6a734c80539796de19e7006324e`; noibo đã kiểm trên host:
`300f0e0f24be64a01473503cf4f086ef0e3829d7`. Primer được đọc trước; COMMON,
FACTS, UPSTREAM và các mục APPROACH được áp dụng với R1/R2/R3 của Opus ưu tiên.
Runtime candidate đã kiểm: `a15423f`, fixture cuối `2242c29`; các commit
sau đó chỉ báo cáo. Bằng chứng: `/work/evidence/i1a/`. Không cài gói, tạo tác tử con, chạy Chromium,
thêm assets/migration/content, sửa producer hooks, push hay kích hoạt public.

## Phần đã tích hợp

Coordinator WeakMap theo app, ports lazy, readiness và inventory frozen; sáu
adapter fleet/needs/services/so/world_v2/abuse cùng adapter shop4 đã có. jobs4,
npc80, rep được kiểm kê; origin giữ nguyên chủ G18 qua quest3_world. Legacy
homes/life/talents/quest3 giữ chủ FEATURES hiện tại. Bốn participant links:true
cài shared cap source, rental provider và home cost source trước listen, đúng
một lần. Một listener start chỉ kiểm thiếu dịch vụ và dừng an toàn.

Safety đánh dấu failed ngay để chặn ready muộn, chờ `app.stop()` hoàn tất rồi
mới reject readiness. `stop_order_red.log` có assertion đỏ trên bản I1 trước
sửa; `stop_order_green.log` đạt cả 4 ca coordinator sau sửa, gồm stop có trì hoãn.

G8/G9/G11 dùng một createPassive. G9 với port tính delta bằng pure reducer
nguyên byte, credit/collect chung q, view từ bucket fleet. Cursor/remainder/day
nằm trong receipt bền `i1_accrual_cursor`; integrated mode không ghi legacy
v2_fleet_till. Startup có balance legacy dương từ chối
`i1_fleet_till_legacy`. Cách reset DB nội bộ dùng tạm, quyền sở hữu và default
không có port được ghi tại [I1_SERVER.md](v2/I1_SERVER.md).

Rental dùng provider thật của G11 và xe sở hữu G9; quote/verify/deliver dùng q
của G11, G11 ghi debit, lease và cap. Fuel đi từ HTTP G15 đến transact G9, giữ
requestId và giá thật, không tạo ledger G15 hoặc cấp xăng trước phản hồi.

Kiểm tra thêm G9/G11 grammar: collect giữ ID/receipt G9 gốc (kể cả 80 ký tự
chữ hoa), ánh xạ SHA-256 cho ID nội bộ G11 vốn chỉ nhận 64 ký tự thường.
Passive RangeError được đổi sang lỗi G9 an toàn status 409; wallet-full vẫn
rollback cả receipt và bucket. `collect_id_compat.log` ghi regression này.

Cap được đổi nguyên bộ trong một commit: CONTRACTS, frozen copies jobs4/pay và
shop_sim, quest3_engine SQL, services counters, talent history. Nguồn đúng năm
loại job_wage/job4_wage/shop4_counter/svc_wage/talent_role_wage; quest pattern
giữ nguyên, amount dương và VN day nửa kín. Talent bỏ phép cộng own riêng.
Không sửa test pin cũ hoặc thêm nguồn cap phụ. Quest3 SQL bổ sung amount>0 để
khớp chính hợp đồng đã có. Weather là pure mapping; string rank semantics giữ
nguyên, object.key và event modifiers cùng đi qua cap shiftPay có sẵn.

## Kiểm thử chức năng và BASE red

Các test mới chỉ được chép sang cây BASE, không chép implementation. Các log
`red_final_server.log`, `red_final_client.log` có lỗi module integration/weather
chưa tồn tại, thiếu fleet service, assert ba nguồn khác năm và `50 !== 70`.
Ca R1 là control phải đạt cả BASE và final để chứng minh hành vi không đổi.

`real_critical.log`, `rental_cap_final.log`, `fuel_real_lease_ready.log` và
`coordinator_final.log` chứng minh:

- G8 và G9 accrual thực vào cùng passive; daily/till room chung, thu riêng
  bucket, tám credit đồng thời, replay, VN midnight và wallet-full rollback.
- Đóng/mở lại PGlite trên đĩa giữ cursor/remainder, không lặp accrual, giữ replay
  thu tiền. Ca `restart_midnight.log` chạy driver qua nửa đêm VN, có credit
  dương ở cả hai ngày, rồi đóng/mở DB và kiểm lại replay. Legacy till dương bị
  từ chối; integrated till writes bằng không.
- Rental quote/lease/duration thật, tám complete chỉ một settlement, thiếu tiền
  rollback, từ chối lease chồng, chạm room còn một đồng vẫn theo cap G11.
- Tám HTTP fuel lần đầu chỉ một debit/receipt; retry giữ kết quả, body đổi bị
  từ chối; foreign/class/far/full/short/container/ambiguous/lease đều fail closed.
  `fuel_foreign_http.log` kiểm ngoại chủ qua chính `/v1/world/buy`: 409 và
  không tạo receipt, không chỉ gọi bridge trực tiếp.
- Thuận/đảo/Fisher–Yates seed 1106 với registry thật đều link trước request đầu;
  gọi ready lặp không đăng ký lại; disabled không chạm app; lỗi link qua G0c.

`i1a_wages.test.js` chạy năm nguồn qua năm consumer thật: jobs4, counter,
ride-seller, street task và talent. Có VN boundary, quest exception, passive và
negative exclusion, talent 800k không cộng hai lần. `i1a_weather.test.mjs` kiểm
mapping, frozen data và peak+night+weather+event qua shiftPay. Fixture boc_xep
dùng modifier thật 0,1 + 0,15 + 0,1 + 0,2 = 0,55 và kiểm trực tiếp trần 0,35.
So sánh trực tiếp
hai export BASE/final trong `rank_actual_base.log` đạt 1.344 tổ hợp string.

Lệnh acceptance giữ nguyên:

```sh
timeout 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1a_*.test.mjs
timeout 1200 bash -c 'cd server && node --test --test-concurrency=1 test/i1a_*.test.js test/services_v2_*.test.js test/fleet_v2*.test.js test/fleet_running.test.js test/shop4*.test.js test/jobs4_core.test.js'
```

Client mới đạt 3/3 (`required_client_review.log`). Server bắt buộc có 83 test:
81 pass, 2 fail, 0 skip/cancel (`required_server_review.log`); cả 12 ca I1a đạt.
Hai hàng fail là một ca G11FUFU ride và parent của nó: fixture tạo job_wage
amount=0 vi phạm wallet_ledger_amount_check; lỗi đã tái hiện nguyên trạng trên
BASE (`base_services.log`), không sửa producer test. Producer regressions đạt
33/33 (`producer_regression.log`); contract comparisons G0c/G2/G8 nguyên byte
đạt 25/25 (`contract_comparisons.log`). Bộ bắt buộc sau sửa safety đã bao gồm cả ca durable midnight và foreign HTTP
fuel mới nhất; hai ca chạy riêng trước đó cũng đạt 1/1 mỗi ca.

## Cờ tắt, phạm vi và chi phí

R1 chỉ thay constant shop_sim. Consumer scene thực chạy mọi shop type/fallback,
tier 0–3, ngày/đêm, people/sign update, aspect/render/dispose; projection SHA256
BASE/final bằng `228895761f447376fac6ea8f34015e6711ccf24cca948282aeccec68a53530dd`.
Không tuyên bố response module shop_sim nguyên byte.

Hai BASE và final với V2 unset/0 có 116 game routes, 5 admin routes, 51 timers,
19 subscription kinds giống nhau; 8 HTTP body ban đầu + 6 economy body có auth
(state/buy/replay/conflict/vehicle/equip) và 3 ACTION_RESULT WS nguyên byte.
Hai PONG chỉ chuẩn hóa serverTime float64 bytes [5,13), chứng minh khác ngay
giữa hai BASE. `off_review_comparison.json` là đối chứng mới nhất sau bản sửa
safety; thư mục `off_extended_{base1,base2,final_review}` giữ thô. Đối chứng
trước đó vẫn giữ nguyên; không giữ token hoặc secret.

Static audit: 7 adapter <=30 dòng, zero integration timers/per-frame callback;
main/npcs/world/quest3_world/G0c registry/passive/pure fleet giữ nguyên byte.
R2 là việc I1c; R3/I1e cần đối chứng producer effects theo quyết định Opus.
V2GATE và release checklist phải được chủ điều phối theo dõi trước public.

Brand grep toàn repo trả 1 vì hit có sẵn ở `js/gfx/profile.js:4`, ngoài
phạm vi và giữ nguyên. `brand_final_audit.log` giữ log audit cuối. Scan mọi code đã đổi
và prose được thêm có 0 hit (`changed_file_brand_scan.json`); không miễn hit mới.

Gate query **FAIL tại I1a**, đã đóng trong I1aFU bên dưới. Đếm
q.one/query/exec trên cùng fixture trực tiếp G9 so với
G9+G8/G11: idle state 9→15 (+6), accrue 9→25 (+16), collect 13→26 (+13).
Raw SQL trong `query_budget.json`, script `measure_queries.mjs`. G11
`server/src/game/passive.js::{load,credit,collect}` khóa/đọc cap sources, earned,
till và ghi receipt riêng; không có seam dùng lại account lock/snapshot.
Không thay pure rules, bypass passive hoặc sửa G11 ngoài allowlist để che gate.
Cần chủ G11/G9 thiết kế seam hiệu quả trước khi đạt ngân sách <=2 query bổ sung.
Đây là số query, không phải benchmark CPU/GPU hoặc chứng nhận 500 CCU.

## Gate còn mở và bàn giao

Requires(BASE) 28/28, Provides 8/8 và scope 64/64 đạt audit cuối.
`gates_final_audit.json` giữ lệnh và exit status; diff whitespace đạt,
changed-file brand scan 0 hit. Global brand vẫn có hit cũ ngoài scope. Inputs **FAIL** đúng
PREFLIGHT_GAPS.md: expected SHA256
`280bdae868f677e15d1f1ecb0e49b817b64ab6a1285cebd4e36cf1384ff43235`, actual
`91cf4626d4e737f247aecdb879a98b427cc4c4ff454ffaa4308753f3f94aba0c`;
attachment có phụ lục Opus, SHA256SUMS chưa khớp. Không sửa input/checksum.

Runner suites.mjs bắt buộc lỗi trước inventory vì guard depth>4 tại tracked
tests/fixtures/gfx_xb3/design/XD1/data, cả BASE và final. Log gốc giữ nguyên.
Fallback evidence chỉ bỏ guard, không đổi test/assertion; cả bốn phase đầu
hit trần 1.200s. Continuation evidence dùng per-test timeout 120s và cùng
inventory cuối. Kết quả riêng suffix, không cộng cơ học với prefix:

| Continuation | Số tệp | Thời gian process | Pass | Fail | Cancel | Skip | TODO |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| BASE client | 398 | 1.147.491ms | 2.507 | 11 | 1 | 33 | 6 |
| BASE server | 194 | 3.299.198ms | 1.490 | 8 | 0 | 13 | 0 |
| Final client | 398 | 1.180.911ms | 2.509 | 10 | 1 | 33 | 6 |
| Final server | 194 | outer timeout, thiếu tổng | — | — | — | — | — |

Ghép TAP theo tên, thay phần overlap bằng continuation: client BASE có
4.612 pass/22 fail/185 skip/8 todo, final 4.615 pass/20 fail/185 skip/8 todo.
Đây là TAP rows gồm cả parent và cancelled, không phải tổng Node duy nhất.
Không có skip/TODO mới. Hai ca timing/allocation từ fail sang pass; hai ca
weather mới pass thay cho module weather chưa tồn tại trên BASE. Tên BASE
`tests/v2/i1a_weather.test.mjs` thiếu ở final vì module đã import được và hai
ca con đã chạy, không phải bỏ tệp. 19 failure final có diagnostic
(error/code/expected/actual/location sau chuẩn hóa root) giống BASE; G12 là
failure mới duy nhất, được ghi riêng bên dưới.

Outer watcher hết giờ; cleanup dừng group con server lúc 2026-11-06T20:43:01.751851+00:00; không có tổng Node cuối.
Trong coverage đã có, merged BASE 1.829 pass/9 fail/16 skip/0 todo, final
1.620 pass/4 fail/8 skip/0 todo. Còn 236 tên BASE chưa có kết quả final;
trong đó 3 hàng file-level BASE lỗi được thay bằng ca con pass
(core_session, i1a_coordinator, i1a_economy); còn 233 tên chưa có coverage.
`coverage_summary.json` giữ phân loại và danh sách, không coi phần chưa chạy
là inherited hoặc pass. 3 failure final server có diagnostic
giống BASE; 1 failure chưa có matching BASE evidence.
`phase_totals.json`, `suite_review.md`, `failure_diagnostics_comparison.json`
và `suite_cleanup.json` giữ process status, mọi thay đổi tên/skip/TODO, coverage
và cleanup. Original full-suite gate vẫn FAIL. waterbfs đạt 5/5.

Client continuation phát hiện **một failure mới**, không phải inherited:
`G12 registry explicit list forwards frozen ctx/true and six orders coexist with
real jobs4/shop4` trong `tests/v2/g12_registration.test.mjs:39` đạt trên BASE,
trượt final với `v2_feature_failed:shop4`. Host của test tại dòng 15 chỉ có
`bus.emit`, thiếu `bus.on`; coordinator safety bắt buộc dùng
`app.bus.on('start')`. `g12_host_gap.json` tái hiện chính TypeError trên nguyên
hàm host của producer test. Test này ngoài allowlist; giữ nguyên test và safety,
không thêm nhánh bỏ kiểm theo hình dạng host. Chủ G12/G0c cần cập nhật fixture
để cung cấp API bus thực, rồi chạy lại full comparison. Runtime với app thật đã
đạt các thứ tự registry và ca G12 default FEATURES; điều đó không làm gate mới
này thành pass.

Server cũng có **một failure mới**, tách khỏi ba hàng fail inherited:
`G16c full FEATURES enabled HTTP:107052B accepted,107053B rejected, real JPEG
res.send and delete` trong `server/test/so_v2.test.js:436` đạt BASE, trượt final
với `service so already provided`. Dòng 438 append `['api/so',feature]` sau
FEATURES; G0c discovery hiện đã đăng ký adapter so nên tuple cũ đăng ký API lần
hai. `g16_registration_gap.json` giữ trigger, stack và chứng cứ hai bên. Failure
xảy ra trước SIGTERM cleanup, không phải artifact của timeout. Chủ G16/G0c cần
chuyển fixture full FEATURES sang một chủ đăng ký discovery và chạy lại HTTP
body/JPEG cases; api/so, main và producer test ngoài allowlist nên giữ nguyên.
Bốn hàng fail server được giữ đủ: ba inherited và một G16 mới. Không bỏ adapter,
đổi FEATURES, hay dùng nhánh tương thích test để che lỗi.

B1: chỉ home cost source có thật; place/helper/driver, eat/ride observers và
weather binding thuộc producer/I1b. Ba_gac giữ rate 1.000 đ/km trên pure table
nhưng G15 chưa có accepted movement-mode binding cho lớp mở rộng này; container
không phải refill người chơi. PostgreSQL row-lock concurrency và host soak chưa
được chứng nhận bằng PGlite. Không có câu hỏi owner chặn phần đã được phép.
Host phải log I1_PRE ở lần merge I1 đầu, refresh_dispatch.py trước I1e với outer
timeout, và chỉ thả I1soak sau I1g; không thể tự tạo lịch sử merge host trong hộp.

Trạng thái lịch sử I1a: PARTIAL — query budget, checksum input, G12/G16
registration regressions và full-suite gate chưa đạt. Kết quả I1aFU bên dưới
thay thế các gate thuộc follow-up này; checksum/full-suite lịch sử không được
nghiệm thu lại.


## I1aFU — sửa hồi quy trên cây đã merge (06/11/2026)

BASE hộp `8910eff` là snapshot một commit. Tiền điều kiện kiểm bằng nội dung:
`export function i1Server` có trong integration/server.js, hash scene cũ có
trong i1a_offgraph.test.mjs. Đọc primer trước, rồi báo cáo và hợp đồng server.
Không dựa vào tổ tiên Git của I1a. Runtime/tests: `ebdd4b2`. Bằng chứng follow-up:
`/work/evidence/i1afu/`; không ghi đè bằng chứng lịch sử I1a.

Bốn fixture đã sửa:

- Coordinator kiểm mọi hàng I1_FEATURES và từng hàng file chưa biết có owner
  `future feature`, provides rỗng, links false; không ghim số file. Snapshot này
  có cả rare_items và kite_feats. Feature explicit tương lai tự gọi ready,
  được kiểm kê mà không trở thành participant bắt buộc.
- R1 bỏ hash toàn cảnh nội thất vốn thuộc job khác. Chỉ ghim định nghĩa export
  của shop_sim do I1a sở hữu, bỏ hai constant JOB_DAILY_CAP_SOURCES/QUEST_KEY,
  chuẩn hóa CRLF→LF. SHA256 mới
  `784e766f543c04b1f58b9f8f16463de0878ef0c090d6edf98cb32dc9bce8679c`
  khớp cả snapshot BASE và final. Không dùng Function.toString của wrapper
  ruleFunction để thay cho thân rule. SHOP_TYPE_META→SHOP4_TEMPLATES vẫn được
  kiểm coverage; scene smoke giữ counts/budget, update/sign, giới hạn people,
  render một lần/aspect và dispose lặp trên mọi type/fallback, tier và giờ.
  Không ghim template, đèn hoặc geometry của interior. r1_controls.json chứng
  minh cap-only/CRLF được chấp nhận, đổi metadata/thân rule bị phát hiện.
- Host G12 dùng createBus thật, on trả hàm off. Không đổi coordinator/safety.
- Fixture enabled G16 dùng FEATURES discovery làm chủ đăng ký Sổ duy nhất;
  ca HTTP vẫn kiểm đúng 107052B nhận, 107053B từ chối, JPEG bytes/type/no-store
  và xóa ảnh. Không đổi API Sổ, Activities hoặc Board.

Giảm truy vấn trong economy/fleet, seam G11 tối thiểu:

- readSnapshot gộp trường cap G8/G9, earned, hai bucket till và balance trong
  một SQL; chỉ những nguồn đã đăng ký được merge, nguồn tương lai chạy callback.
  G11 tiếp tục sở hữu passiveCap, room, receipt/replay và toàn bộ ghi tiền.
- withAccount khóa account active thật một lần, dùng lại trong cùng q/work và
  xóa marker ở finally. Không cache khóa/snapshot qua transaction hay ngày VN.
  Snapshot mới được đọc sau mutation để không giữ cap/till cũ.
- Fleet đọc row/cursor/xe có thứ tự trong một statement, đối chiếu trường bền
  vừa đọc để bỏ ghi fleet/xe/cursor không đổi. Idle poll không ghi DB. Cursor
  vẫn bền trong receipt cũ; không có migration, thay pure reducer hoặc ghi till
  legacy. Không truyền passive thì đường đọc/ghi cũ giữ nguyên.

measure_queries.mjs đếm mọi q.one/query/exec, gồm deferred economy write;
không đếm migration/setup hoặc BEGIN/COMMIT. Cùng fixture cũ: một car sở hữu,
assigned và driver active, nguồn cap G8 thật nhưng chưa có shop; đo idle, thêm
một giờ cùng ngày rồi state, collect ngay. Số tiền accrue/collect cả hai đường
đều 1.250 đ; till sau collect bằng 0.

| Request | G9 trực tiếp | I1a trước sửa | I1aFU | Thêm so G9 |
| --- | ---: | ---: | ---: | ---: |
| idle state | 9 | 15 (+6) | 5 | -4 |
| accrue state | 9 | 25 (+16) | 11 | +2 |
| collect | 13 | 26 (+13) | 15 | +2 |

Ngân sách **PASS trên cùng fixture**; query_before.json/query_after.json giữ
SQL thô và số đếm. Regression mới kiểm <=2, idle không ghi, tiền bằng đường
producer, marker bị xóa khi callback throw và nguồn cap chưa biết vẫn có hiệu
lực. Trên implementation BASE với nguyên test mới, ca đỏ ở assertion idle
không được ghi (query_regression_base.log); không phải thiếu module/test.
Không suy rộng thành chứng nhận CPU/GPU/500CCU hoặc trần query cho mọi số
khoảng accrual qua nhiều ngày VN; các boundary/restart được kiểm chức năng.

### Nghiệm thu I1aFU

```sh
timeout 900 node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/i1a_*.test.mjs tests/v2/g12_registration.test.mjs
cd server && timeout 900 node --test --test-concurrency=1 test/i1a_*.test.js test/so_v2.test.js test/services_v2_*.test.js test/fleet_v2*.test.js test/shop4*.test.js
```

Client đạt **8/8**, không fail/skip/cancel/TODO (client_final.log).
Server đạt **91/93**: 2 hàng fail duy nhất là G11FUFU ride amount=0 và
parent; không skip/cancel/TODO. Cả 13 test I1a đạt, gồm regression budget
mới. server_committed.log là lượt cuối trên commit runtime ebdd4b2;
server_final.log giữ lượt đầy đủ trước đó cùng 91/93.
Bốn lỗi mục tiêu đã tái hiện trước sửa (client_before.log/server_before.log).
Cặp G11FUFU ride amount=0 đã tái hiện trên BASE với cùng constraint 23514
wallet_ledger_amount_check; không sửa/skip test G11. unchanged_contracts.json
kiểm SHA256 nguyên byte ba test G11, pure fleet/services/own, shop_sim,
interior/shop4, API services/so và main. Kiểm thêm fleet_running.test.js ngoài
lệnh acceptance: 7 pass/1 fail cả BASE và final; ca migration240 ghim chỉ 240
nhưng snapshot đã có 241/242. fleet_running_base.log/fleet_running.log giữ
cùng assertion, không sửa producer test.

Đối chứng I1a off chạy helper i1_inventory.mjs hai lần BASE rồi final, mỗi lần
V2 unset và 0. off_comparison.json deep-equal toàn projection sau chuẩn hóa
chỉ PONG serverTime float64 bytes [5,13); hai BASE khác byte ngay trong trường
đó. Mỗi cấu hình giữ 116 route game, 5 admin, 51 timer, 19 loại subscription,
8 HTTP body ban đầu, 6 body economy có auth và 3 ACTION_RESULT WS giống byte.
Không đổi flag-off graph hoặc Activities/Board API.

Waterbfs 5/5; Provides 8/8. Checker Requires của attachment cũ đạt 27/28
trên cả BASE và final: matcher dòng wage cap còn đòi ba nguồn trước I1a,
trong khi cây đã merge đúng năm nguồn như task. Giữ nguyên checker và hợp
đồng; requires.log/requires_final.log ghi đúng một FAIL lịch sử này.
Diff whitespace/scope follow-up và brand phần sửa đạt; brand toàn repo vẫn có hit cũ js/gfx/profile.js:4.
Không cài deps, tạo sub-agent, sửa schema/content/assets/producer rules, push
hoặc chạy browser/GPU. Hai suite full lịch sử, checksum attachment và các gap
B1/I1b/V2GATE giữ nguyên trạng thái lịch sử; follow-up này chỉ nghiệm thu hai
lệnh đã giao, budget và off comparison. self_review.md ghi từng gate.

STATUS: GO — I1aFU; các gate follow-up đạt, chỉ còn cặp G11 amount=0 được miễn theo acceptance.
