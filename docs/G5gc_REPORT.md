# G5gc — kiểm lại hợp đồng tích hợp vận tải

Ngày 2026-11-07. Archive BASE `d60bd6cd7a912d56076f0eaebfaeaa8de5ad1e5c`
(`git rev-list --max-parents=0 HEAD`), không dùng host SHA làm BASE. Primer được
đọc trước mọi thao tác; G5gc-in README, COMMON, APPROACH_G5 và báo cáo G5g đã đọc.
Input G5g kiểm SHA256SUMS 13/13; G5gc-in là reference, không dùng kết quả cũ làm
nghiệm thu. Một tác tử, không cài gói, không push, không mở Chromium. Evidence
mới ở `/work/evidence/g5gc/`, trần40MiB. Hashes đầu vào đầy đủ ở
`input_SHA256SUMS.txt`, `input_PROVENANCE.json`, `reference_input_hashes.json`;
nguồn upstream đối chiếu BASE ở `upstream_unchanged.json`. G5g_REPORT.md giữ nguyên.

## Quyết định semantic gate

**NO-GO: contract G2d/I1a weather A5(ii).** G5aK đã sửa đúng blocker cũ:
REQUIRES42/42, supplement21/21 và precheck G5aK29/29 đều đạt trên dispatch.
Không còn NO-GO slot G5a/G14. Lý do mới là ca weather bắt buộc của amendment
không tương thích với projection có chủ ý trong hợp đồng G2d hiện tại.

A5(ii) đòi `weatherOf=(at,input)=>input.ctx.weather` nhận authority ctx mang
`jobWeather({kind:'showers'})`, để physics và pay cùng mưa. Nhưng server
`offers.js` và solo `jobs4.js` đều tạo input bằng `trustedContext(ctx)`:

| Điểm đọc thật | Giá trị quan sát |
|---|---|
| Authority ctx.weather | `{kind:'showers',rain:true,key:'rain'}` |
| offerContext input.ctx.weather | `{rain:true}` |
| weatherOf trả về theo A5(ii) | `{rain:true}` |
| jobWeather(result), đúng A5 | `{kind:null,rain:false,key:null}` |
| REAL G2 offer modifiers của taxi | `[0.2]` |

`host.js trustedContext` chỉ giữ rain boolean; `kind/key` đã mất trước khi gọi
port. I1a `jobWeather` đúng khi coi `{rain:true}` là invalid, và A5(iii) còn buộc
package giữ hành vi đó. Vì vậy không thể suy ngược kind từ rain, nới normalizer,
hoặc dựng input khác cho callback rồi nói đã đạt A5(ii). Không sửa host, offers,
solo engine, rank, weather_ctx hoặc I1 ngoài allowlist.

External sampler đóng trên ONE jobWeather value hoạt động qua REAL online/solo
engine; đây là control xác định đúng ranh giới lỗi, **không thay thế callback
bắt buộc của A5(ii)**. G2d/I1a cần thống nhất đầu vào offer hook hoặc task owner
điều chỉnh ca A5(ii) sang sampler đã bind. G5gc không tự chọn thay đổi contract.
Đây không phải lỗi object weather trong rank của G5g cũ: `.key` đã có và pay
đọc rain đúng. A5(iv) trustedContext deriving `{rain:true}` cũng đạt riêng.

## Chữ ký đã kiểm và giới hạn nghiệm thu

- G2d `createJobs4({db,tables,plugins,policies,authority,playtime,bus,now,flags})`,
  `JOBS4_POLICY_HOOKS=['offerContext','accept']`,
  `offerContext(q,{account,jobId,rank,role,groupId,at,ctx})` với ctx projected.
  Output JSON≤8192B; engine giữ gameHour/role/groupId. Accept ordinary/group
  cùng q trước UPDATE; required hook thiếu gây `jobs4_policy_missing`.
- REAL `api/jobs4.register(app,opts)` chuyển plugins/policies; handler giữ engine
  trong closure. Nó resolve `quest3Authority.context`, không đọc `opts.context`.
  Handoff I1 phải bind đúng authority service hiện tại, không dùng option bị bỏ qua.
- `createSoloJobs4` hook đồng bộ, thenable hook bị `policy_async`500; G20 nested
  transaction bảo toàn rollback ví/ca. G2 giữ pendingWallet, không có ví riêng.
- `trustedContext(ctx)` và REAL `host.evaluate` gọi validate trước G0 score hai
  đối số. G5gc chưa tạo transport wrapper; seam control không là G1 acceptance.
- G14 `createV2Kit({doc,tables,lang,tier})`, real G5a frame và bốn mounts đã có.
  Public remainingS/quality đổi sang remainingMs/value tại kit boundary;
  MiniGameFrame giữ headerElement/bodyElement/footerElement. I1f phải dùng cùng
  lang và truyền nguyên kit object. Composition `mountTransportJob` chưa có.
- G9r `createFleet(...).transact(account,body)` và `createSoloFleet(...).transact(body)`
  cung cấp report_use/fuel/repair, ACK use/fuel/repair thực. G5e sở hữu prediction,
  G9 giữ tiền/tank/condition. Không tạo reducer hoặc ledger khác.
- G11 `createServices(...).registerProvider('ride',p)` nhận
  jobId/quote/verify/deliver; G11 giữ bonus thật+10% trên cap1.25 và pair cap.
  Chưa có provider G5gc; không nhận G3 hoặc short/unseated business witness đạt.

## Kiểm chứng mới

Tất cả evidence dưới `/work/evidence/g5gc/`. Cả BASE và candidate dùng:

```sh
CHROME_PATH=/work/evidence/g5gc/chromium-disabled-by-task
PW_PATH=/work/evidence/g5gc/playwright-disabled-by-task.mjs
```

Hai đường dẫn không tồn tại; `node_only_env.json` lưu cấu hình. Client luôn có
`--test-timeout=120000`; không mở trình duyệt. Lệnh đầy đủ, cwd, UTC và exit code
ở `*_exit.json`, `verification_exits.json`, `run_suites.py`.

| Kiểm tra | Kết quả | Evidence |
|---|---|---|
| Input SHA256 / REQUIRES / supplements | 13/13; 42/42; 21/21 | input_sha256.txt; requires.txt; requires_supplements.txt |
| G5aK precheck thật | 29/29, exit 0 | g5ak_precheck.txt |
| Weather probe mới, BASE rồi candidate | mỗi bên 7 tests: 3 pass, 4 fail, exit 1 | semantic_weather_base.txt; semantic_weather_final.txt |
| Gate 1(a–f) controls, client | 37/37, exit 0 | semantic_upstream_client.txt |
| Accept transaction/API/group + G9r controls, server | 9/9, exit 0 | semantic_upstream_server.txt |
| Provides checker + import/exercise | 0/7; chưa có bốn module | provides_final.txt; provides_imports_final.txt |
| Full client BASE | 4.988 tests: 4.806 pass, 32 fail, 1 cancelled, 141 skip, 8 TODO; exit 1 | client_base.txt |
| Full client candidate | 4.988 tests: 4.809 pass, 32 fail, 1 cancelled, 138 skip, 8 TODO; exit 1 | client_final.txt |
| Full server BASE | 1.968 tests: 1.947 pass, 5 fail, 16 skip; exit 1 | server_base.txt |
| Full server candidate, lượt chạy lại hoàn tất | 1.968 tests: 1.947 pass, 5 fail, 16 skip; exit 1 | server_final.txt; server_final_exit.json |
| Waterbfs | 5/5 đích tới được, exit 0 | waterbfs.txt; water_debug.png |
| Brand toàn cây | cùng một hit kế thừa tại js/gfx/profile.js:4; không có hit mới | brand_comparison.json |
| Scope/brand phần thay đổi/whitespace | ba path đúng allowlist; 0 hit mới; đạt | scope.json; changed_file_brand.json |

Weather probe chạy bằng lệnh giống nhau, chỉ đổi `G5GC_ROOT` và cwd BASE/candidate:

```sh
G5GC_ROOT=/work/base node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 /work/evidence/g5gc/semantic_weather.test.mjs /work/evidence/g5gc/semantic_weather_transport.test.mjs
```

Nó kiểm cả minimal seam và REAL taxi factory/route qua REAL HTTP register và solo
engine. Các dòng assertion `false !== true` trong BASE xác nhận pay có rain 0.2
nhưng task physics khô. External sampler và projection `{rain:true}` là ba
control đạt riêng. Đây là **base-red semantic weather**, không phải ba business
witness taxi debit/rollback, trusted far finish hoặc ride short/unseated.

Gate 1 controls mới chạy REAL normalizeLog/host, stored-task re-score, rejection
trước pay/XP, G2d accept ordinary/HTTP/group rollback, offerContext, G11 provider
shape, REAL G14 kit qua frame/bốn mounts/update/dispose và G9r report_use/fuel/
repair online/solo. Chúng không thay nghiệm thu package G1–G4. Bốn module runtime
và tests acceptance G5gc chưa được tạo vì semantic NO-GO trước coding; không
chạy glob test không tồn tại rồi gọi đó là base-red.

Full suites chạy serial, lệnh chính xác:

```sh
node --import ./tests/net/register.mjs --test --test-timeout=120000 --test-reporter=tap --test-concurrency=1 tests/*.test.mjs tests/net/*.test.mjs tests/v2/*.test.mjs
cd server
node --test --test-reporter=tap --test-concurrency=1 test/*.test.js
```

So sánh client theo tên: 0 thêm/bớt test, 0 lỗi mới. Ba skip→pass là N1 lite và
hai H7/H6 pose vì candidate có lite assets, BASE worktree không có; bốn skip chỉ
khác mô tả missing input A12. Không tính các skip là acceptance pass. Danh sách
đầy đủ theo tên, occurrence và dòng TAP: `suite_comparison.json`,
`suite_failures.json`, `*_records.json.gz`.

Các lỗi client tái hiện trên BASE gồm pin/tree/shader/import isolation, locale,
thiếu input E3, migration 220 chờ 232 nhưng cây đã 242; browser-dependent club
form/G9 phone thất bại vì đường dẫn browser cố ý không tồn tại. Interior lifecycle
timeout 120 s và ba lỗi tick kế tiếp cùng tồn tại hai bên. Server BASE có migration
G9r pin trước 241/242, netprobe, G11 wallet amount constraint (một child và parent)
và worldV2 duplicate service. Cả năm failure rows giữ nguyên ở candidate. Không
sửa lỗi kế thừa ngoài phạm vi.

Lượt server candidate đầu bị mất tiến trình sau gián đoạn API, không có exit
marker hoặc TAP summary; giữ nguyên ở `server_final_interrupted.txt`, không nhận
là full-run. `resume_server_suite.py` đã chạy lại riêng full server với đúng argv/
env, hoàn tất 07:43:14 UTC; client hoàn tất được giữ nguyên. Không có OOM event
được ghi nhận lúc kiểm lại.

Server by-name: 0 thêm/bớt, 0 outcome/skip-reason đổi, 0 lỗi mới. Hai full runs
không có SIGTRAP; `channels`, `f2_anticheat_port`, `world_v2_http` không có khác
biệt nên điều kiện rerun A6 không phát sinh. WorldV2 duplicate-service là lỗi
kế thừa giống nhau, không phải Wasm flake. `server_flake_audit.json` giữ quyết
định này; không chạy lại suite sau khi chỉ sửa tài liệu.

## Defaults, phạm vi và handoff

`defaults_inventory.json` kiểm lại TỪNG giá trị của inventory G5g bằng deep-equal
với transport.defaults, fleet_running toàn bảng, fleet.taxiApprenticeRental,
economy.living.fuelPerKm và hash transport table trên dispatch:5/5 nhóm khớp,
331 giá trị; `defaults_recheck.json` giữ lượt đối chiếu cuối.
Không thêm runtime default. Inventory mới ghi rõ owner đã duyệt tất cả default
06/11 khoảng15:50 (“Duyệt hết”); prose “proposal” lịch sử trong JSON không là
câu hỏi duyệt mới. Đường dẫn OWNER_DECISIONS trong repo và APPROACH_I1 không có
trong cây/input này. Attachment có snapshot OWNER_DECISIONS ngày 05/11, chưa
chứa lần duyệt 06/11; approval/delta binding trong đề là nguồn có thẩm quyền.

| Giá trị | Nguồn đã đối chiếu |
|---|---|
| taxi30.000đ, lease60phút, xe ôm0đ | fleet.json; jobs_transport.defaults |
| fare min(40.000,ceil1000(5.000+7.000×km)) | transport defaults / task |
| ride≥max(150m,0.6×planned), đích≤40m, alight≤10s | task§5; không triển khai |
| trusted finish30m,2000events,256B/event,256KiB request | transport telemetry / G2 |
| ETA1.3/(0.7×vmax), minimum1.05×vmax, ca4–8phút | transport.defaults / jobs.json |
| rain brake0.85; hot180/360s; window−30/+60s; door6m; efficiency1.15; taxi40km/h | transport.defaults |
| tanks120/120/300/300km; wear0.5/km+2/bump; bump4m/s; repair600/point≤60.000 | G9r fleet_running / economy |
| fuel1000/2500/4000đ/km; ba_gac→motorbike; tractor job miễn | economy / G9r / owner |
| weak<30,stall<10 hoặc hết fuel; accel0.7; push1.2m/s | G9r thresholds / transport.defaults |

Chỉ sửa runbook G5_INTEGRATION, tạo báo cáo G5gc và append một mục KNOWLEDGE EOF.
Không runtime/test/upstream/asset/dependency/migration/default boot edit, không
sửa báo cáo G5g lịch sử. Không nhận DEPS_OK hoặc Provides đã có.

Checkpoint đầu `f5305db` lúc 03:52 UTC, trước mốc 135 phút; `2f70343` lưu runbook,
`624555f` lưu bằng chứng client/semantic. Không có feature work sau semantic stop.
Lượt server bị gián đoạn được giữ và chạy lại trong thời gian còn lại. Evidence
thường dưới 6 MiB, dưới trần 40 MiB; `evidence_manifest.json` ghi byte/hash cuối.
Self-review ở `self_review.md` đối chiếu từng item, giữ FAIL cho G1–G4, business
witness, Provides và world diag; zero-new-fail không biến package thành GO.

**WEATHER_SAME_VALUE — I1b/I1f bắt buộc:** cùng ONE jobWeather value phải đi vào
engine ctx và transport weatherOf. Chỉ bind engine ctx làm pay mưa nhưng physics
mặc định khô. External sampler controls không nghiệm thu binding production.
Observer server alight/current sessions, runner/plugin+policy wiring, G9 backend,
G15 fuelTank và G5f→G15/I1 transit vẫn là handoff rõ ràng. World diag cần stock
launcher có Chromium; lượt này cấm browser. Waterbfs không là world smoke.
PGlite không chứng minh PostgreSQL row-lock nhiều connection; không đo perf/GPU.

STATUS: NO-GO: contract G2d/I1a weather A5(ii) mất kind/key trước weatherOf; runtime G5gc chưa triển khai.
