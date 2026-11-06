# G5g — cổng ngữ nghĩa tích hợp jobs4

Ngày 2026-11-06. Archive BASE `05c26a5adaa76fa1302190731f2be9fbf18ba49a`,
lấy bằng `git rev-list --max-parents=0 HEAD`; không dùng host SHA làm BASE.
Primer đã được đọc trước mọi thao tác. Input `/work/attach/G5g-in/` được kiểm
SHA256SUMS 13/13; provenance khai noibo `762e2c8849b6c88beb38cafecf6a2dd42cfb6fb8`.
Binding revision 06/11 của đề và merged `docs/v2/JOBS4_POLICIES.md` thắng
HOST_GAPS/excerpts lịch sử. Không có APPROACH_G2d.md/APPROACH_G5g.md riêng trong
attachment; đã dùng delta trong đề và merged docs. Một tác tử, không cài gói,
không thêm asset hoặc thay upstream. Sự cố suite tự chạy browser được ghi rõ
bên dưới; không tính kết quả đó vào nghiệm thu. Evidence ở
`/work/evidence/g5g/`.

## Kết quả cổng trước triển khai

**NO-GO contract G5a/G14.** Các tên export đều tồn tại nhưng real G14 kit không
đáp ứng prop/slot contract mà real G5a frame yêu cầu. `docs/v2/G5_TRANSPORT.md:136`
ghi rõ prop semantics này phải được chứng minh với kit thật ở G5g.
APPROACH_G5 §8.1 yêu cầu dừng triển khai và báo NO-GO khi export có nhưng
signature/semantics lệch. Không thêm kit thay thế hoặc sửa G5a/G14 ngoài allowlist.

| Bề mặt | G5a frame gửi/yêu cầu | G14 thật nhận/thực hiện |
|---|---|---|
| MiniGameFrame slots | header/body/footer Element, phải giữ đủ ba node | chỉ bodyElement, header/footer tự dựng |
| ShiftTimer | remainingS | remainingMs |
| QualityMeter | quality | value |
| update | giữ slots và transport DOM | dựng lại content, chỉ giữ bodyElement từ props |

Probe fake document chỉ mô phỏng DOM; kit, model, renderer, update và frame là
module merged thật. Native G14 control render timer 04:00 rồi update 03:00,
meter 1,25 và giữ bodyElement thành công. Props của G5a cho timer `—còn lại`,
meter `Chất lượng—`. Mount frame của cả xe ôm, taxi, giao hàng, xe tải đều ném
`transport_g14_slot_contract` ở frame.js:242 trước scene/controls gameplay.
Owner xử lý: **G5a phối hợp G14**, gồm mount, update, đơn vị timer, meter và
disposal; không chỉ bỏ assertion slot. Shape thời tiết còn lệch giữa G2/G2d,
ghi riêng bên dưới, không được che thành một weather source đã hoạt động.

Lệnh cùng probe trên BASE và cây làm việc:

```sh
G5G_ROOT=/work/base node --test --test-reporter=tap --test-concurrency=1 /work/evidence/g5g/semantic_ui.test.mjs
G5G_ROOT=/work/repo node --test --test-reporter=tap --test-concurrency=1 /work/evidence/g5g/semantic_ui.test.mjs
```

Cả hai exit 1, **1 pass / 4 fail / 0 skip**. `base_fail.txt` chứa lỗi assertion
thật, không phải thiếu test filename:

```text
not ok 2 - G5g semantic gate e/G4: REAL G14 kit injected into REAL G5a xe_om frame must mount
Actual message: "transport_g14_slot_contract"
not ok 3 - G5g semantic gate e/G4: REAL G14 kit injected into REAL G5a taxi frame must mount
not ok 4 - G5g semantic gate e/G4: REAL G14 kit injected into REAL G5a giao_hang frame must mount
not ok 5 - G5g semantic gate e/G4: REAL G14 kit injected into REAL G5a xe_tai frame must mount
```

Đây là red của **upstream semantic gate**, không phải red/green của sản phẩm G5g
đã hoàn thành. Chưa viết bốn module runtime hoặc các test acceptance mới trong
repo; không chạy glob thiếu filename để nhận một red giả. `Provides` checker
exit 1, **0/7** đúng trạng thái chưa triển khai. Không nhận DEPS_OK hay GO.

## Hợp đồng G2d/G9r quan sát được

REQUIRES đính kèm đạt **42/42**, supplement đúng đề đạt **10/10**. Log
`requires.txt`, `requires_supplements.txt`; hashes nguồn `upstream_hashes.txt`.
G2d đã giải quyết HOST HOLD cũ; không quy lỗi accept/trusted finish cho việc
thiếu seams nữa.

- `createJobs4({db,tables,plugins,policies,authority,playtime,bus,now,flags})` và
  real `api/jobs4.js register(app,opts)` nhận policies; `JOBS4_POLICY_HOOKS`
  frozen bằng `['offerContext','accept']`. Plugin required thiếu hook gây
  `jobs4_policy_missing` khi dựng engine.
- `offerContext(q,{account,jobId,rank,role,groupId,at,ctx})` chạy trước makeTask
  trong transaction; output JSON tối đa 8192 UTF-8 bytes. G2 giữ
  gameHour/role/groupId. `applyAcceptPolicy(engine,q,input)` chạy sau kiểm slot,
  trước UPDATE accepted, trên ordinary accept và group start. Handler HTTP giữ
  engine trong closure. Solo hooks đồng bộ với cùng store transaction.
- `trustedContext(ctx)` frozen giữ position hữu hạn, vehicle bounded JSON và
  weather rain boolean. Host gọi validate với log/task clone frozen và context
  này trước G0 `score(events,task)` hai đối số. Reject làm invalid, verified time
  0; G2 settlement trả 0 tiền/0 XP.
- `normalizeLog` thật giữ nguyên envelope và payload ở 2000 events; 2001 gây
  event_limit. Một event đúng 256 UTF-8 bytes được giữ; 257 hoặc chuỗi tiếng Việt
  vượt byte bị event_bytes. Probe `semantic_envelope.test.mjs` đạt 4/4, exit 0.
  Control đầu dùng elapsed 1.007s bị future_event vì phép nhân floating point;
  đã sửa fixture thành 2s và giữ log thử đầu, không sửa host.
- G11 `createServices(...).registerProvider('ride',p)` chấp nhận đúng bốn function
  jobId/quote/verify/deliver trong control thật. Đây chỉ là seam proof, chưa phải
  G5g provider hoặc tiền cho một chuyến thật.
- G9r `createFleet(...).transact(account,body)` /
  `createSoloFleet(...).transact(body)` cung cấp report_use/fuel/repair và các
  detail use/fuel/repair như tài liệu G9r. G5e adapter dựa trên reducer đó, không
  có công thức fuel/wear riêng. Focused client upstream đạt 42/42, zero skip;
  trong đó real G9r online/solo chạy 38 bước, cùng reply/state/wallet. G5e
  real migrated grid và state/fuel chip regressions đạt. Không tính các bài
  upstream này là acceptance composition G5g.

## Weather và defaults

Probe thật: `shiftModifiers(tables,{jobId:'taxi',gameHour:12,weather:'rain'})`
trả `[0.2]`; đổi thành `{rain:true}` trả `[]`. `trustedContext` giữ object rain
nhưng biến string rain thành null. Cần G2/G2d và I1/G1 thống nhất shape lẫn
nguồn; G5g không sửa rank.js hoặc tự cộng tiền mưa. Không nhận mưa end-to-end
đạt chỉ vì test hai hàm riêng đều chạy.

Không thêm DEFAULT runtime. `defaults_inventory.json` giữ toàn bộ defaults G5a
hiện hữu, bảng G9r và provenance, cùng mọi hằng của probe. Các giá trị mục tiêu
chưa được triển khai:

| Giá trị | Nguồn / quyền sở hữu |
|---|---|
| rental taxi 30.000 đ | fleet.json taxiApprenticeRental |
| lease 60 phút; xe ôm 0 đ | jobs_transport.defaults / APPROACH §5.10 DEFAULT |
| fare base 5.000 + 7.000/km, làm tròn 1.000, cap 40.000 | G5a defaults / APPROACH §5.11; cap đề |
| ride displaced ≥max(150m, 0,6×planned), đích ≤40m, alight ≤10s | task §5 / APPROACH §3.8 |
| trusted finish ≤30m, 2000 events, 256 B/event, 256 KiB request | G5a telemetry + G2/G2d; đề |
| ETA ×1,3/(0,7×vmax), minimum path/(1,05×vmax), ca 4–8 phút | G5a defaults, G0 jobs |
| rain brake 0,85; hot180/360s; window−30/+60s; door6m; efficiency1,15; overspeed40km/h | G5a defaults / APPROACH §5 |
| tank120/120/300/300km; wear0,5/km+2/bump; bump4m/s; repair600/point≤60.000 | G9r bảng thật, thắng proposal G5a |
| fuel1.000/2.500/4.000 đ/km; ba_gac dùng motorbike; tractor job miễn | economy living + G9r/owner 05/11 |
| weak<30, stall<10/hết fuel, accel0,7, push1,2m/s | G9r thresholds; G5a effect defaults |

Pothole radius phải theo geometry; truck loadingDurationS chưa có default
production. Không tự nâng fixture 8s/5s thành cấu hình. Chủ dự án/owner còn phải
xác nhận các DEFAULT G5a như lease/fare/rain/window; không chờ duyệt trong lượt.

## Phạm vi bàn giao và cổng chưa đạt

Chỉ thêm báo cáo này, `docs/v2/G5_INTEGRATION.md` và một mục G5g tại EOF
KNOWLEDGE.md. Runbook ghi target I1 snippets và gắn nhãn chưa runnable vì G5g
Provides chưa tồn tại. Không có importer/route registry, migration, dependency,
asset, SQL interception, DB facade, engine/kit thay thế hoặc thay đổi default boot.

G1–G4 **chưa đạt**: chưa có real transport plugin wrappers, taxi policy/lease
online-solo, ride provider/observer, flag precedence/module-off proof hoặc real
kit mounts qua client index. Base-red business witness (taxi hook thật debit và
rollback, 31m unpaid, G11 ride short/unseated) chưa chạy vì cổng trước triển khai
trượt; không dùng dummy-policy regression làm bằng chứng thay thế.

Waterbfs exit 0, năm điểm tới được; log và ảnh trong evidence. Stock world diag
chưa chạy: tools/diag.mjs gọi openGame; launcher mở Chromium và GPU lock. Đề
chỉ cho Node/PGlite/fake document, assets none. Đây là cổng host world-diagnostic
chưa giải quyết, **không phải end-to-end world smoke pass**. I1 còn plugin/policy
wiring, runner/real kit, vehicle templates, G9 backend/G15 fuelTank, weather và
server alight observer. G5f transit là handoff G5f→G15/I1 riêng.

Sai sót QA: dù đề yêu cầu Node-only, image thực tế có `/usr/bin/chromium` và
Playwright. Hai lượt BASE ban đầu tự chạy bài browser của suite cũ trước khi phát hiện:
A9 raster và club_form ở cả hai lượt (chi tiết từng dòng trong
browser_incident.json). Không có lệnh stock world/diag/shooter riêng. Đã dừng runner, giữ log
`client_base_unbounded.txt` / `client_base_browser_detected.txt`, loại chúng khỏi
đối chứng cuối. `node_only_env.json` ghi CHROME_PATH/PW_PATH trỏ tới hai đường
dẫn không tồn tại cho cả BASE/candidate; các browser tests được skip hoặc báo
lỗi môi trường theo hành vi cũ, không được nhận PASS. Đây là vi phạm giới hạn
của lượt đầu, không gọi thành bằng chứng QA hợp lệ. Lệnh client nguyên bản còn
treo ở interior_lifecycle với timeout=0; đối chứng hữu hạn dùng cùng
`--test-timeout=120000` hai phía, giữ nguyên mọi source test/runtime.

## Kiểm chứng Node/PGlite và checkpoint

Môi trường đối chứng chung:

```sh
export CHROME_PATH=/work/evidence/g5g/chromium-disabled-by-task
export PW_PATH=/work/evidence/g5g/playwright-disabled-by-task.mjs
# Từ /work/base rồi /work/repo:
node --import ./tests/net/register.mjs --test --test-timeout=120000 --test-reporter=tap --test-concurrency=1 tests/*.test.mjs tests/net/*.test.mjs tests/v2/*.test.mjs
# Từ /work/base/server rồi /work/repo/server:
node --test --test-reporter=tap --test-concurrency=1 test/*.test.js
```

Checkpoint 21:59 UTC tại commit eaae9fe, trước mốc 135 phút; checkpoint đầu
4cf281f. Full-suite BASE/candidate và focused commands đã hoàn tất tuần tự. Logs/exits được lưu dần, không xoá
kết quả fail. `suite_comparison.json` đối chiếu tên + số lần xuất hiện, chuẩn hoá
chỉ prefix checkout; skip/TODO và thay đổi outcome được giữ riêng.

| Lượt đã xong | tests / pass / fail / cancelled / skip / TODO | exit |
|---|---|---|
| client BASE (timeout hữu hạn) | 4608 / 4441 / 20 / 1 / 138 / 8 | 1 |
| server BASE | 1902 / 1882 / 4 / 0 / 16 / 0 | 1 |
| client candidate (timeout hữu hạn) | 4608 / 4441 / 20 / 1 / 138 / 8 | 1 |
| server candidate | 1891 / 1868 / 7 / 0 / 16 / 0 | 1 |
| focused upstream client + stored-task control | 42 / 42 / 0 / 0 / 0 / 0 | 0 |
| focused upstream server | 46 / 44 / 2 / 0 / 0 / 0 | 1 |
| server targeted rerun BASE | 19 / 19 / 0 / 0 / 0 / 0 | 0 |
| server targeted rerun candidate | 19 / 19 / 0 / 0 / 0 / 0 | 0 |

Focused client dùng real G2/G2d host/solo, G9r parity, G5e state/chip/authority,
và `semantic_stored.test.mjs`. Control sau dùng test plugin qua REAL engine
online/solo: honest nhận 16.250 đ/12 XP; đổi marker từ stored42 thành client99,
trusted31m hoặc thiếu trusted đều done, 0 tiền/0 XP, không wage. Solo giữ tiền
ca trong pendingWallet đúng bridge G2, không tự tạo grant. Đây là bằng chứng
seam rescore/envelope/validate, không phải taxi/transport G5g đã triển khai.

Focused server chạy từ server bằng `node --test --test-reporter=tap
--test-concurrency=1 test/jobs4_policy.test.js test/jobs4_core.test.js
test/services_v2_engine.test.js test/g5_running_parity.test.js`.
G2d required-hook/ordinary+8 replay/rollback/group/offerContext/real HTTP facade
và trusted finish đều đạt. G11 có một subtest fixture cap vi phạm
wallet_ledger_amount_check, làm parent test fail; lỗi đã tái hiện trong full BASE.
Full BASE còn test G9r migration chỉ mong240 nhưng migration242 đã merged, và
netprobe1≠0. Không sửa fixture hoặc upstream để làm xanh. Danh sách tên và
assertion trong `suite_failures.json`/raw TAP.

Client có **0 tên mới/mất, 0 outcome đổi, 0 skip reason đổi**; 21 dòng TAP fail
bao gồm 20 fail và một cancelled, giữ nguyên trên hai cây. Ngoài các assertion
kế thừa (J5 hash, i18n, E10 census, E15 shader, capture/audit, J11 CSS, J12b
repro, traffic scope, G3 isolation, migration220), browser bị chặn làm club_form
và G9 phone lỗi môi trường; thiếu hero keep và contracts EISDIR cũng đã có trên
BASE. interior_lifecycle có timeout120s rồi các lỗi tick/parent liên quan. Xem
đủ tên, location và assertion ở suite_comparison.json và suite_failures.json;
không nhận skip/TODO hay lỗi thiếu input là đạt.

Full server candidate có **3 failure rows mới, 13 tên mất, 2 tên file thêm**:
channels.test.js và f2_anticheat_port.test.js bị V8/Wasm SIGTRAP
(`jit_page.has_value()` / `allocations_.erase(addr) == 1`); G15b HTTP assertion
2≠1 tại world_v2_http.test.js:103. Bốn failure rows cũ giữ nguyên (G9r migration,
netprobe, G11 fixture cap và parent). Không có thay đổi runtime giữa hai cây,
nhưng full server comparison vẫn **FAIL**, không được gọi no-new-fail PASS.
Chạy lại cùng ba file, BASE trước rồi candidate, bằng:

```sh
# cùng env chặn browser như trên; từ server của từng cây, tuần tự
node --test --test-reporter=tap --test-concurrency=1 test/channels.test.js test/f2_anticheat_port.test.js test/world_v2_http.test.js
```

Hai lượt đều 19/19, zero skip, exit0 và tên/outcome giống nhau. Rerun chỉ chứng
minh các khác biệt full-run không tái hiện ở targeted run; không xoá log crash
hoặc khẳng định đã sửa. Evidence server_recheck_base/final.txt và
server_recheck_comparison.json. Lệnh semantic client đầy đủ ở
verification_pipeline.sh; không thay engines/SQL/app.db để vượt gate.

Giới hạn: PGlite không chứng minh row lock PostgreSQL nhiều connection. Không
đo FPS/frame/drawcall trong hộp. Brand tool nguyên bản fail một hit inherited
js/gfx/profile.js:4, output BASE/candidate byte-identical; changed-file scan0.
Scope/runtime parity/diff-check đạt, ba đường dẫn được phép và Knowledge EOF.
Self-review `/work/evidence/g5g/self_review.md` giữ FAIL cho mọi acceptance chưa
có chứng cứ. Tổng evidence thường khoảng 5 MiB (inventory.json ghi số byte
cuối), dưới trần40MiB; không có asset hoặc mã dependency sao chép. Commit cuối
chỉ chốt tài liệu/bằng chứng. Bốn Provides module vẫn thiếu, 0/7 checker và
0/7 dynamic imports; không test được API vắng mặt. Tất cả G1–G4 và base-red
business witness vẫn FAIL, cùng world-diag/I1/H1 gate mở.

STATUS: NO-GO: contract G5a/G14 props/slots/update không tương thích; weather G2/G2d chưa thống nhất; runtime G5g chưa triển khai.
