# G5gcFU — attempt B, tích hợp vận tải

Ngày 2026-11-07. BASE archive root `34262f874d22a6978b7a8823f9a959d9a34238cc`.
Một tác tử, không cài package, không browser, không push. Primer đọc trước.
Evidence `/work/evidence/G5gcFU/` được ghi trong lúc làm; trần 40 MiB.

## Phạm vi đã triển khai

Bốn module mới: shared transport index, server jobs4 transport, solo wrapper,
client mini-game index. Đủ bảy Provides (checker 7/7); REQUIRES42/42.
Các runtime dùng REAL G2/G5b/c/d/G9/G11/G14/G20; không thay pay/scoring/running
formula hoặc source files của các owner đó. Các file host/offers/weather_ctx/
rank và báo cáo G5gc lịch sử giữ nguyên.

Taxi rental dùng G2d ordinary accept/group start cùng q: debit30.000đ,
lease60phút, lowercase job4rent key, cutoff exclusive, replay miễn thu,
short wallet409, rollback ledger/task/group. Xe ôm0đ không có receipt rental.
Ownership ở rank cao đọc G9. Trusted finish wrapper kiểm vị trí≤30m và REAL
trailer replay trước G0 score hai đối số; ca invalid không tiền/XP.
Ride provider chọn anchor/route/fare ở server, current session tokens, fail
closed khi short/unseated/fast/stale/reconnect/restart/alight không được chứng
thực. G11 thật trả tiền, giữ cap3 và bonus+10%; provider không grant.
Solo giữ G2 pendingWallet và G20 wallet/store.tx; fleet là backend G9 thật.
Client dispatch giữ nguyên bốn mount và object kit, disposal do runner sở hữu.

**WEATHER_SAME_VALUE — required I1b/I1f:** A5(ii) đã theo amendment: ONE
`W=jobWeather({kind:'showers'})` vào authority ctx và `weatherOf=()=>W`.
REAL offers của cả server và solo có task.rain true và modifier của jobs row.
Unbound/error/invalid fallback dry có diagnostic; solo thenable bị consume.
Không suy kind từ rain. I1b snippet dùng quest3Authority service context qua
app.replace (API registry thật), không truyền opts.context bị bỏ qua.

`initialObservation` phải là pose/velocity/heading thật do authority cấp;
wrapper giữ nguyên và từ chối thiếu, không tạo observation đứng yên giả.
I1 cấp geometry radius và crane duration, giữ task start pose lúc bắt đầu
capture; fixture0.6m/8s không là runtime default. Handoff đầy đủ và signatures:
`docs/v2/G5_INTEGRATION.md`.

## Input và preconditions

G5gc report tồn tại, last STATUS NO-GO. offers.js import trustedContext từ
`js/shared/v2/jobs/host.js` (host nằm trong shared, không có server-local
host.js); weather_ctx export jobWeather tồn tại. Check dựa file content.
Input SHA256:18/18 khớp, gồm G5g13 và G5gc5. defaults_recheck đối chiếu đủ
5 nhóm: transport defaults/hash, fleet rental, fleet_running, fuel rates.
Không thêm balance default; các ngưỡng ride từ task, freshness từ G11.

Attachment không có riêng G5gc.md hoặc APPROACH_G5g.md được nhắc trong đề;
có APPROACH_G5.md/COMMON/CONTRACTS và hai báo cáo lịch sử. Đã dùng các hợp đồng
merged cùng amendment hiện tại; không dựng lại một văn bản bị thiếu.

## Kiểm chứng

Focused client:45/45 và server:48/48, không skip/TODO
(`client_focused.tap`, `server_focused.tap`). Ba business
witnesses chạy cùng script trên BASE/candidate: BASE0/3, candidate3/3. BASE
ordinary accept giữ100.000 thay vì70.000; far finish vẫn trả tiền; ride chưa
có provider (`service_unavailable`). Candidate sửa cả ba qua G2/G11 thật
(`business_base.tap`, `business_final.tap`, `business.test.mjs`).

Dispatch table dùng pickup thật cho passenger/delivery và port gate thật cho
xe tải; cả bốn sinh route directed hợp lệ. Pickup passenger quá xa port làm
truck no_route_in_shift đúng policy, đã giữ probe và đổi test về job start
đúng; không sửa route/time budget để ép một offer ngoài phạm vi.

Các lượt focused đầu chứng minh G1–G4; lỗi bổ sung ở fixture rank (500XP vẫn
học việc), requestId G9 dưới8 ký tự và giả định free repair cho xe chưa stall
được giữ trong edge_initial/edge_final logs rồi sửa fixture theo G9 thật.
Không nới runtime contract để làm xanh.

Baseline full đầu thiếu Git metadata của archive, đã dừng và lưu
client_base_archive_incomplete.tap, không dùng làm acceptance. Baseline lại
có metadata tại đúng BASE; client/server full chạy nối tiếp, cùng env chặn
browser và timeout client120s. Checkpoint runtime/tests `dede2c1`; không thay
runtime trong lúc full suites. Checkpoint báo cáo trung gian `11f2101`.

| Full suite | Tests | Pass | Fail | Cancelled | Skip | TODO | Exit |
|---|---:|---:|---:|---:|---:|---:|---:|
| Client BASE | 5083 | 4904 | 29 | 1 | 141 | 8 | 1 |
| Client candidate | 5128 | 4952 | 29 | 1 | 138 | 8 | 1 |
| Server BASE | 1989 | 1968 | 5 | 0 | 16 | 0 | 1 |
| Server candidate | 2037 | 2016 | 5 | 0 | 16 | 0 | 1 |

Full by-name: client thêm45 occurrences PASS, server thêm48 occurrences PASS;
0 tên mất và0 lỗi mới ở cả hai suite.
Ba skip→pass là N1 lite và hai H7/H6 pose: candidate có lite assets, BASE
không có. Bốn skip A12 chỉ khác danh sách input thiếu. Không nhận các delta
môi trường đó là cải tiến của G5gcFU. Tên/occurrence/outcome/skip reason và
diagnostic ở suite_comparison.json, suite_failures.json và *_records.json.gz.

So với failure list đính kèm, client BASE hiện có21 tên lỗi chung và9 tên thêm
đã có sẵn trên dispatch: E3c1 thiếu immutable BASE input (5), G9FU browser,
I1c pin, XB2a isolation và frame allocation annotation. Server BASE có4 tên
lỗi chung và1 tên thêm worldV2 duplicate service. Reference lịch sử chỉ dùng
đối chiếu nguồn gốc; gate0-new-failure dùng BASE của lượt này.

Sáu file test mới chạy trên BASE sau full baseline, chỉ copy test, không copy
runtime:8 tests,2 controls PASS,6 FAIL,exit1. Cả sáu file lỗi module transport
chưa tồn tại; g5g_contracts có assertion import thất bại có tên cụ thể.
Các dòng đỏ trong new_tests_base_red.tap:

```text
not ok 1 - server/test/jobs4_transport_engine.test.js
not ok 2 - server/test/jobs4_transport_ride.test.js
not ok 3 - G5gcFU G1 exports four frozen REAL plugins with trusted validation and required passenger accept
not ok 4 - tests/v2/g5g_mounts.test.mjs
not ok 5 - tests/v2/g5g_rules.test.mjs
not ok 6 - tests/v2/g5g_solo.test.mjs
```

Ba business assertions riêng ở trên chứng minh thay đổi hành vi, không chỉ
missing-import: thuê taxi trừ đúng tiền, far finish không trả tiền, ride có
provider chạy qua REAL G11.

Lệnh nghiệm thu (argv/cwd/exit đầy đủ trong evidence):

```sh
node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/v2/g5g_*.test.mjs
cd server
node --test --test-reporter=tap --test-concurrency=1 test/jobs4_transport_*.test.js
# Full client, từ gốc từng cây:
node --import ./tests/net/register.mjs --test --test-timeout=120000 --test-reporter=tap --test-concurrency=1 tests/*.test.mjs tests/net/*.test.mjs tests/v2/*.test.mjs
# Full server, từ server/ của từng cây:
node --test --test-reporter=tap --test-concurrency=1 test/*.test.js
```

Cả hai cây dùng CHROME_PATH/PW_PATH là đường dẫn cố ý không tồn tại trong
evidence để giữ Node-only. run_suites.py, run_base_red.py và *_exit.json giữ
argv/cwd/exit/thời điểm; các phase đều tuần tự.

Brand base/candidate: cùng1 hit kế thừa js/gfx/profile.js:4, zero new.
Waterbfs5/5, PNG/log lưu evidence; stock diag cần browser, không chạy theo
binding G5g. Không coi fake document là world/GPU validation hoặc PGlite là
PostgreSQL row-lock proof.

## Defaults và giới hạn bàn giao

defaults_recheck.json so sánh từng giá trị của cả5 nhóm inventory với bảng
thực, kể cả hash jobs_transport. Không thêm số cân bằng runtime hoặc sửa
default owner; các input geometry/crane bắt buộc do I1 cấp.

| Giá trị dùng/giữ nguyên | Nguồn |
|---|---|
| Taxi30.000đ/lease60phút; xe ôm0đ | fleet.json / transport.defaults |
| Fare min(40.000,ceil1000(5.000+7.000×km)) | transport.defaults / task |
| Ride≥max(150m,0.6×planned),đích≤40m,alight≤10s | task |
| Freshness2500ms,channel fallback1 | REAL G11 presence contract |
| Finish30m,2000events,256B/event,256KiB/request | transport telemetry / G2 |
| ETA1.3/(0.7×vmax),minimum1.05×vmax,ca4–8phút | transport.defaults / jobs.json |
| Rain brake0.85,hot180/360s,window−30/+60s,door6m,efficiency1.15,taxi40km/h | transport.defaults |
| Tanks120/120/300/300km,wear0.5/km+2/bump,bump4m/s,repair600/point≤60.000 | G9 fleet_running |
| Fuel1000/2500/4000đ/km,ba_gac→motorbike,tractor job miễn | economy / G9 / owner |
| Weak<30,stall<10 hoặc hết fuel,accel0.7,push1.2m/s | G9 thresholds / transport.defaults |

WEATHER_SAME_VALUE bắt buộc I1b/I1f cùng observation/geometry/crane/runner và
server alight observer. World diag/gameplay thật thuộc I1/H1, theo scope
Node-only của G5g; không mở Chromium và không đưa kết luận hiệu năng.

Full-suite failures đều đã có trên BASE: client29 và server5; server hiện có
4 tên chung với failure list lịch sử và 1 tên hiện có thêm trên dispatch
(G15b, lỗi `worldV2 already provided`). A6 so sánh theo tên/occurrence xác nhận
0 lỗi mới, còn G5 focused/business/flag-off/contract gates đều đạt.

STATUS: GO: G5gcFU runtime, Provides, focused acceptance và full-suite zero-new-failure gate đạt; các lỗi nền và I1/H1 host gate được ghi rõ ở trên.
