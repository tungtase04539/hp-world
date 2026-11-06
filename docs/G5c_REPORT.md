# G5c — Xe ôm và taxi

Mốc archive BASE: `ebf2bad5c4e6cf37d3aa6ee7ac831b44ea582a5d`; source input được xác nhận: `762e2c8849b6c88beb38cafecf6a2dd42cfb6fb8`. Bảng G5a SHA256 `9cf7f839d1b645f6b4671464f522fc7e26de494b7b4482d0c896fc36c7d41fa6`. Không đổi bảng, frame/common, G0, traffic, input, vehicle builder, dependencies hoặc server.

## Hợp đồng và phạm vi

Đã đọc primer trước mọi khám phá, COMMON, BASE_FACTS, APPROACH §§3/5/6/7/9, D5 §§1/2.2/9, dữ liệu props/cues/layout và hợp đồng G5a. SHA256SUMS và 15 REQUIRES đạt. Năm Provides đã có, được import/thực thi qua các test G5c; metadata SVG được parser kiểm với input. Bằng chứng ngoài repo: `/work/evidence/g5c/`.

- `makeXeOmPlugin(table)` và `makeTaxiPlugin(table)` trả G0 `definePlugin({id,group:'transport',roles,makeTask,score,minDurationS})` frozen. Chỉ dùng bảng injected; không DOM/I/O/global time/random. Clone snapshot trước freeze, không đóng băng dữ liệu caller.
- `makeTask(seed,rank,ctx)` nhận `{jobs,weather:{rain},vehicle:{kind,owned},initialObservation:{atMs:0,x,z,v,h[,a]},startAccess,potholeRadiusM,planRoute,role?,group:{size}?,bookingAtMs?}`. Booking dùng ms tương đối accept, không đồng hồ thời tiết riêng. HUD giữ ý khách/tâm trạng; lịch hẹn ở step trước boarding, sau đó hiện ETA/quãng đường; cue signal chỉ nối thông tin quan sát vào hint. `potholeRadiusM` bắt buộc host cấp theo geometry, không có default sản phẩm.
- Port routing đồng bộ `planRoute(fromAccess,toAccess,{vehicleKind})->{ok:true,points,roadIds,distanceM}`. Plugin kiểm access projection, selectable/component, chiều đường, tổng độ dài, từng cạnh và nối road chỉ tại vertex thật chung; không lập đồ thị thứ hai, không nối giao cắt khác tầng. Lỗi port/no route trả lỗi có cấu trúc. G5d/I1 nối planner thật.
- Xe ôm roles `tai_xe/truong_doan/thanh_vien`; hai role đoàn chỉ ở `tho_ca`, tối đa ba xe. G2 giữ nhóm và task/log độc lập mỗi thành viên; HUD gap6–20m chỉ hướng dẫn. `chu` trả `management_g9`. Học việc thuê; thợ có xe riêng/khách quen.
- Taxi role `tai_xe`; học việc thuê, thợ có cockpit, thợ cả booking±60s tại boarding. Want/targets/weather/route được snapshot bất biến. Xe ôm bắt buộc mũ, áo mưa khi task mưa rồi mới board; taxi bắt buộc board→meter.on→stopped destination→meter.off→alight. Handovers remote/moving/duplicate/sai thứ tự/target/thiếu telemetry sau cùng bị invalid.
- `mountXeOm(host,ports)` / `mountTaxi(host,ports)` trả frozen `{update(patch?),resize(size),dispose(),primary(),frame,state,events,score}`. Ports: table/task/G0 jobs, kit G14 Element API, clock.now (relative), vehicle.observe, emit đồng bộ, onComplete(request), scene.acquire→{update,dispose}, camera/controls theo G5a; optional requestForEvents, trustedFinishContext, signals.read, needs.effects, audio, onLeave. `emit` reject/throw/async chặn finish. `onComplete` chỉ sau REAL scoreLog valid, đúng một lần, chỉ gửi envelope chứa events, không quality/money/seed/rank.
- UI chỉ compose `createTransportFrame`; không HUD/kit/vehicle thứ hai. E/C1 theo ngữ cảnh; Tab/C2 bật route xe ôm; C/C2 cockpit taxi thợ+. Không lấy phím T của chat. Frame cho cốc40×64, ETA, chữ sự kiện/độ êm, meter nền tối/Saira, want/mood, night/reduced motion. Scene lease nhận task/props/budget và trạng thái handover, passenger, poncho, potholes phía trước≤30m, route view; host render theo D5 và giới hạn budget. Âm chưa tồn tại được giữ im lặng.
- CSS lease theo document; mượn link có sẵn, tháo link tự tạo khi last dispose. Camera/controls/bounds listener/scene/DOM được trả ở mọi lối thoát, kể cả partial mount. Xe ôm dùng camera delta +0,3m/+0,5m từ G5a. Needs chỉ truyền animation, không chấm điểm/tiền.
- `onRideChange(fn)->off` là observer seam duy nhất ở runtime cũ. Thông báo đúng sau apply thành công, kể cả DECLINED/EXPIRED, trước pState/UI; off idempotent, listener ném lỗi được cách ly. Không sửa consent, seat hay age.

## Defaults và nguồn

Inventory đầy đủ giá trị + provenance nguyên G5a: `defaults_g5a.json`; các giá trị G5c dùng, cách diễn giải và fixture riêng trong `defaults_g5c_used.json`. Các con số dùng bởi G5c:

| Giá trị | Nguồn / ý nghĩa |
|---|---|
| quality .8/1/1.25; .8+.45*s; weights xe ôm/taxi .5/.3/.2 | COMMON + G0 + G5a qualityWeights |
| phanh>4,5m/s²; lean>28°; ổ gà>15km/h; pickup3m; 0–3 ổ/100m; đoàn≤3/gap6–20m | G5a D5 tolerances |
| mưa giảm ngưỡng phanh×.85; taxi quá tốc>40km/h | G5a APPROACH proposals, chưa quyết định cân bằng cuối |
| incidents0/≤1/>1→perfect/good/miss | D5 taxi perfectViolations/goodViolations; tái dùng band comfort, cần owner cân bằng |
| time perfect≤ETA, good≤G0 shift max, miss sau đó | diễn giải ETA COMMON và G0 shiftMinutes; không thêm cutoff mới |
| xe ôm arrival/handovers=min(comfort,time) | diễn giải D5 arrive perfect=on-time+Êm, good=on-time; bỏ/sai handover luôn INVALID |
| taxi booking±60s | D5 bookingToleranceS; tại boarding, cho phép tới sớm đợi |
| ETA straight×1.3/(.7*vmax); minimum path/(1.05*vmax); shift4–8 phút | COMMON/G5a defaults/G0 jobs |
| vmax moto11.11/car13.89m/s | shared/constants.js hiện hữu |
| cước min(40000,ceil1000(5000+7000×km)) | task + G5a APPROACH defaults; quote hiển thị, không cộng NPC pay |
| rain+.20, taxi night+.15, cap modifier+.35 | G0 jobs/economy/clock qua G2; chỉ PORT FIXTURE tại đây, không nhân lần hai |
| tel≥333⅓ms, reaction≥250ms±1, beat≥120ms,2000events/256bytes/256KiB, trusted finish30m | G5a telemetry contract |
| park.2m/s, speed tolerance4m/s, heading50°, stationary.05m/3°, road radius20m, g9.81; replay.5m/3° | G5a measurement proposals; giữ nguyên, owner review |
| glass40×64, ổ gà phía trước30m, chase+.3m/+ .5m, sự kiện3s | D5 gauges/camera/violation cue |
| nước20–85% chiều cao cốc, tilt hình giới hạn±28° | ánh xạ hình tự dựng theo D5; chỉ hiển thị, không tham gia score |
| C1≥48,C2≥44,gap≥8; thực tế frame56/44/8, cách drive12px | D5 và G5a frame; inventory có toàn bộ responsive layout/camera defaults |
| capture cadence = max(minInterval,ceil(maxShiftMs/capacity)) | capacity suy từ max request bytes, envelope thật, mandatory beats và max256byte/event+1 dấu phẩy; không jitter/catch-up giả |
| .6m pothole radius, flat ground2m, QA driver/input thresholds, props tham chiếu không có dims | chỉ QA/test fixture, không phải default gameplay/route/world |

Sai làn/overspeed được tính thành các episode liên tiếp từ telemetry trên các đường G5a gần vị trí thật, kể cả đường ngoài planned route. Client viol/bump chỉ hạ chất lượng; red_light không chấm. Signal cue chỉ tồn tại nếu host inject read-only API. Không sửa traffic module. Meter chỉ đo quãng đường khi đang bật; không rental/ledger/pair cap/fuel/tip bonus ở đây.

Còn câu hỏi owner: ba band comfort/time/arrival là diễn giải định tính D5, cần balance khi playtest người thật; geometry radius/collision/access validity do host cấp. G9 quyết định running cost, G2 quyết định tiền/XP/modifier, G11 premium; G5c không thay các chủ đó.

## Kiểm chứng

Baseline full client: 3081 tests,2940 pass,7 fail,126 skip,8 TODO; server1506 tests,1489 pass,1 fail,16 skip. Lỗi client kế thừa: VI/EN completeness, E10 census, E15 shader pin, X0aF parity input validation, J11 CSS scope, migration220 public/game. Server kế thừa probe PING/socket limits. Raw logs `client_base.txt`, `server_base.txt`; exit1.

Test mới được viết trước product, copy ONLY test files vào `/work/base`, chạy đúng focused command ở base trước implementation: 33 fail/0 pass do module sản phẩm chưa có và thiếu onRideChange; `base_fail.txt`. Bản test cuối mở rộng cũng copy lại/rerun trên base: `base_fail_final_tests.txt`,39 fail/0 pass, không skip/TODO. Đây không phải lỗi thiếu tên test. Trên nhánh focused cuối41/41, không skip/TODO,exit0: `focused_final.txt`. Một lượt chạy nhầm ở BASE được giữ riêng trong `focused_accidental_base.txt`, không dùng làm kết quả nhánh. Năm Provides đạt: `provides_final.txt`;15 REQUIRES: `requires_final.txt`. `base_failure_lines.txt` giữ dòng lỗi có số dòng. Khi self-review thêm regression pure helper, bản40 test lại đỏ40/40 ở BASE trước sửa (`base_fail_final_tests_40.txt`). Bản cuối41 test cũng chạy BASE FIRST:41 fail/0 pass (`base_fail_final_tests_41.txt`), rồi nhánh đỏ thật một assertion HUD (`booking_red.txt`,40pass/1fail). Sau sửa HUD và mở rộng profile cho mọi rank/role:41pass/0fail, không skip/TODO. Giữ log40pass trước sửa ở `focused_before_booking.txt`.

Browser duy nhất do `/opt/box/game-shot.mjs` sở hữu, CDP tái sử dụng cho stage và stock diagnostic assertions. QA stage dùng N1 và existing createVehicles/dynamics thật; G14/routing/flat scene là fixtures được ghi rõ trong trace, không chứng minh G2 online hoặc world navigation. Mọi sample/reaction lấy performance.now thật; bot điều khiển qua DOM key/pointer, không sửa clock hay pose trong chuyến. SwiftShader chỉ kiểm chức năng, không kết luận FPS/GPU.

Cổng chưa đạt phải ghi trung thực: test G5a flag-off đang so nguyên byte ride.js với archive, xung đột observer seam bắt buộc G5c. Không sửa test/upstream/BASE để làm xanh. G5c chứng minh parity hành vi ride, constants/geometry/driving và default boot bytes độc lập; full-suite cuối xác nhận lỗi mới đó, nên NO-GO theo đề. Stock diag thiếu `audit/herokit_keep_v1.json` trên cả hai cây; không nhận subset thế giới là stock-diag PASS.

G5g còn phải chứng minh host REAL G2 trusted finish context, rental debit/shift reward và G14 thật; I1 nối boot/offer/store/scene/control/routing/providers/manifest. Không tuyên bố thanh toán người thật hoạt động.

Lệnh QA `node tools/qa/g5c_shots.mjs --out /work/evidence/g5c/shots` đã exit0. Một phiên QA helper sở hữu, CDP dùng lại cho views/followup/diag. Full suite bắt buộc giữ browser probes sẵn có chạy serial, không chồng phiên QA.

| Vòng hoàn tất | Events | Giây thật | REAL scoreLog | Request UTF8 |
|---|---:|---:|---|---:|
| Xe ôm PC1280×720 |491|252,0755|valid .86|82803B|
| Xe ôm portrait390×844 |502|252,1879|valid .86|85292B|
| Taxi PC1280×720 |703|358,2972|valid .975|118844B|
| Taxi portrait390×844 |706|358,4731|valid .975|119170B|

`shots/shots.json` và traces gzip giữ task/control/events/score thật. Hai landscape844×390, rain/night/reduced-motion/left-hand,0 overlap/overflow; primary56px, secondary44px,gap≥8px,glass40×64. Lượt thành công0 pageerror/console/request lỗi;10 mount/cancel cycles trả leases/DOM/style về0. Followup CÙNG browser (`scene_followup_command.txt`, `shots/final_scene.json`) kiểm nguồn ở thời điểm chụp, route rendered, canonical N1 theo SEAT_POS/hip anchor, cockpit/meter D5 .16×.05×.07 và Saira.10 rendered cycles geometry11/texture5 ổn định, owned resources0,scene8/vehicle pool2 giữ nguyên. Followup traces là partial logs, không thay complete loops. Các view này chụp trước sửa helper freeze/HUD; snapshot nguồn trong hash manifest giữ nguyên. Đã xem ảnh PC/portrait/landscape/cockpit/world.

Giữ failed attempts: cốc co40px/resize ban đầu; bot sai steering/reverse bị validator từ chối; N1 FileLoader ERR_ABORTED; world resume sai receiver. Sửa CSS/QA adapter rồi chạy lại cùng browser, không nới validator. `shots/source_hashes_delta.json`: shooter khác ở sửa world-rAF restore trong finally, pure xe_om khác ở ba wrapper freeze kết quả helper sau self-review; mount xe_om khác ở ghép chữ booking/signal. Manifest nguồn cuối đã refresh. CSS/stage/camera không đổi. Self-review bổ sung regression HUD booking/signal: muốn giữ ý khách/tâm trạng, lịch hẹn chuyển sang step trước boarding và cue đèn đỏ nối vào hint. Thay đổi mount này chưa có browser rerun. Chrome đã đóng nên KHÔNG chạy lại browser nguồn cuối; focused41/41 sau sửa HUD và replay bốn trace bằng pure source cuối đạt deep-equal (`node /work/evidence/g5c/replay_browser_traces.mjs`, `browser_trace_replay.json`). Đây không phải final-source browser rerun.

World helper `shots/images/world/summary.json` PASS: vào game,0 JS/GLB/request lỗi,2/2 asset URL lần tải cuối thành công,Chromium156,tier1 SwiftShader. Stock diag base/branch dùng nguyên assertions qua adapter CDP cùng world: cùng exit1 vì thiếu committed `audit/herokit_keep_v1.json`; source adapter trong evidence. Hai bộ assertions đọc CÙNG branch world, không phải hai world boot độc lập; `diag_scope_erratum.md` đính chính câu metadata cũ nói byte runtime bằng BASE quá rộng vì ride seam. Live traffic74xe/10walker có0 sai làn/offroad/overlap/wrongway/outside; subset KHÔNG phải stock-diag PASS. Water BFS cả hai cây exit0, đủ5 điểm đến (`waterbfs_base.txt`, `waterbfs_final.txt`).

Brand gate nguyên bản baseline/final cùng exit1,1 hit kế thừa `js/gfx/profile.js:4`,77allowed/0stale. Changed-file scan hiện0 hit (`brand_changed.json`); không sửa tool/allowlist. Scope checker đạt, ride đúng seam, mọi path regular/allowlisted; KNOWLEDGE chỉ append. Full client lượt đầu bắt thêm lỗi helper chưa freeze kết quả; đã giữ log `client_before_helper_freeze.txt` (9fail, gồm7 inherited+G5a byte+helper). Regression mới có assertion thật trong `helper_freeze_red.txt`, sửa ba wrapper freeze dữ liệu tự tạo và kiểm caller vẫn mutable. Full client trước sửa HUD (40 test) được giữ riêng trong `client_before_booking.txt`; full client nguồn cuối:3122 tests,2983pass/8fail/123skip/8TODO,exit1. Cả41 test G5c pass, không có test G5c skip/TODO. So theo tên (`client_compare.json`):41 test mới pass, không mất test;7 lỗi kế thừa giữ nguyên diagnostic; duy nhất một lỗi mới `G5a flag-off parity: existing runtime bytes, imports, vehicle creation and ride lifecycle equal archive root`, assertion tại `tests/v2/g5a_frame.test.mjs:127` so Buffer ride.js9810byte với BASE9525byte. Đây là seam bắt buộc; không thể sửa gate trong phạm vi. Ba N1 test skip→pass vì asset lite ở nhánh nhưng không có tại BASE, không tính là cải tiến G5c.

Server cuối:1506tests,1489pass/1fail/16skip,exit1; `server_compare.json` không test thêm/mất/status đổi, không diagnostic đổi, không lỗi mới. Lỗi kế thừa `/probe answers PING, closes on anything else, enforces the per-socket limits` giữ nguyên assertion1≠0. Không chạy lại server cho thay đổi chữ HUD vì không đổi server/pure/shared seam. `suite_compare_final.txt` chứa so sánh cả hai suite.

Mỗi tệp mới được gắn với một regression đặt tên:

| Tệp mới | Regression / chứng cứ |
|---|---|
| js/shared/v2/jobs/transport/xe_om.js | `G5c xe_om regression: factory and REAL scoreLog reject a skipped helmet transition`; thêm pure export frozen-results regression |
| js/shared/v2/jobs/transport/taxi.js | `G5c taxi regression: factory and REAL scoreLog reject a skipped meter transition` |
| js/jobs4/transport/xe_om.js | `G5c xe_om mount regression: imports inert; ten mount/cancel cycles restore camera, controls, scene and DOM` |
| js/jobs4/transport/taxi.js | `G5c taxi mount regression: imports inert; ten mount/cancel cycles restore camera, controls, scene and DOM` |
| css/v2/transport/xe_om.css | `G5c CSS/stage/shooter regression` + DOM/ảnh glass40×64 và reduced-motion |
| css/v2/transport/taxi.css | cùng regression + meter Saira/dark face trong `final_scene.json` |
| tests/v2/g5c_transport.test.mjs | skipped helmet/meter qua REAL scoreLog: BASE đỏ trước product, nhánh xanh |
| tests/v2/g5c_ride.test.mjs | `G5c ride regression: actual init event notifies applied state once, before pState/UI; off removes observer` |
| tests/v2/g5c_mounts.test.mjs | mount lifecycle red→green; `G5c finish-context regression` dùng validator3args thật |
| tools/qa/g5c_stage.html | `G5c CSS/stage/shooter regression` + bốn full control/event traces và canonical N1 |
| tools/qa/g5c_shots.mjs | cùng regression + helper command exit0, cùng CDP và mười rendered cycles |
| docs/G5c_REPORT.md | review đặt tên `G5c report preserves inherited/new failure distinction`: đối chiếu compare_suites, scope và self_review; không thêm test giả kiểm prose |


## Lệnh kiểm chứng

Chạy tuần tự từ `/work/base` trước và `/work/repo` sau; server chạy trong thư mục `server/` tương ứng. So kết quả bằng tên test và occurrence, không chỉ số fail:

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g5c_*.test.mjs
node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 tests/*.test.mjs tests/net/*.test.mjs tests/v2/*.test.mjs
node --test --test-reporter=tap --test-concurrency=1 test/*.test.js
node /work/attach/G5c-in/check_contracts.mjs requires /work/repo
node /work/attach/G5c-in/check_contracts.mjs provides /work/repo
node tools/qa/g5c_shots.mjs --out /work/evidence/g5c/shots
node tools/waterbfs.mjs
node tools/ci_brand_grep.mjs
```

Stock diagnostic dùng loader CDP trong evidence để tái sử dụng duy nhất browser của helper; nguyên assertions của `tools/diag.mjs` được giữ. Lệnh/loader và lỗi cụ thể ở `shots/diag_base.txt`, `shots/diag_branch.txt`, `diag_scope_erratum.md`; không chạy thêm world. Kiểm bổ sung: `node /work/evidence/g5c/compare_suites.mjs`, `node /work/evidence/g5c/check_scope.mjs`, `node /work/evidence/g5c/brand_changed.mjs`, `git diff --check`, `git diff --stat ebf2bad5c4e6cf37d3aa6ee7ac831b44ea582a5d`, `git diff --name-status ebf2bad5c4e6cf37d3aa6ee7ac831b44ea582a5d`. Kết quả cuối và mọi FAIL được đối chiếu trong `/work/evidence/g5c/self_review.md`.

Checkpoint đã commit `58ade66` lúc00:04UTC (~110phút); fix helper `36089ad` lúc00:14UTC (<125phút). Cả hai có Co-Authored-By đúng yêu cầu. Commit review cuối chỉ gồm tệp allowlisted.

STATUS: NO-GO: seam ride bắt buộc gây lỗi mới ở G5a byte-parity; stock diagnostic thiếu audit, brand toàn repo kế thừa lỗi và browser nguồn cuối chưa được chạy lại


## G5cF — vòng sửa cuối (2026-11-06)

BASE của hộp này: `db995f48` (rv/G5c; hộp ghi nhầm 5a71e759, đã đối chiếu merge-base). Primer được đọc trước. `jobs/G5c.md` không có trong repo hoặc attachment; dùng yêu cầu G5cF, bản APPROACH/COMMON/D5 đã cung cấp và hợp đồng G5c ở trên, không dựng lại spec thiếu. `SHA256SUMS` đạt; hash từng nguồn ở `/work/evidence/g5cf/input_hashes.json`. Bảng G5a vẫn SHA256 `9cf7f839d1b645f6b4671464f522fc7e26de494b7b4482d0c896fc36c7d41fa6`.

### Thay đổi

1. Stage QA gắn mũ dự phòng vào socket đầu đã fit của N1, socket là con của bone `Head`. Khi `helmet=true`, mũ giữ trên đầu cả trước boarding và khi ngồi đúng `SEAT_POS`; bỏ cách đặt rời giữa xe và khách. `job_props.json` không có `dims` cho `helmet_spare`, mà tham chiếu `D4 helmet_hand (js/helmet.js geometry)`: dùng lại geometry/material và fit N1 của chính nguồn đó, bỏ scale đồng nhất `.13`. Geometry/material dùng chung không bị dispose; mesh riêng được tháo khỏi đầu khi trả scene lease. Không đưa tọa độ/placement của fixture vào product.
2. Meter taxi có padding trái 18 px; dot 6×6 px, trái 6 px, giữa chiều cao, dịch Y −50%. Khi chạy màu xanh; khi nghỉ nền sáng dịu và viền 1 px tối hơn, không còn đọc liền với số tiền như dấu độ.
3. Dấu nước tràn dùng 22 px, line-height 1, bóng `0 0 2px var(--fill-quiet)`, giữ `var(--alert)`.
4. `taxi.css` import `xe_om.css`; glass/water/surface/drops chỉ có một bộ rule. Cả hai mount nhận transition height .3s và transform .2s, tắt theo setting hoặc media reduced-motion. Không tạo stylesheet mới ngoài allowlist.
5. Nhãn thành “Bật đồng hồ” / “Tắt đồng hồ”. Nút vẫn 56×56 px, cả hai nhãn vừa ở viewport điện thoại 390 px; không sửa frame G5a.
6. Áo mưa fixture dùng một mesh 32 tam giác, đỉnh uốn qua vai rồi rủ xuống hai bên và trước/sau; theo transform của hành khách. Kích thước `.9×1 m`, cao đỉnh local `1.37 m`, độ rủ `.3/.52 m` là art fixture, không phải thông số gameplay/D5 mới. Không thêm texture/material/draw call so với mesh áo mưa cũ.

Bổ sung regression cho quyền sở hữu chung CSS, nhãn đầy đủ và vòng đời hàm RAF của QA. Test `g5c_ride` đọc đúng BASE vòng sửa (đã có observer), yêu cầu nguyên byte `ride.js` bằng BASE trong trường hợp này; BASE trước observer vẫn chỉ cho phép seam cũ. Hai import dùng query khác nhau để không chia sẻ singleton khi chạy test ngay trong BASE. Không sửa/strip nội dung BASE để làm xanh; không sửa test G5a.

### Kiểm chứng và ảnh

```sh
node --import ./tests/net/register.mjs --test --test-concurrency=1 tests/v2/g5c_*.test.mjs
node /work/attach/G5c-in/check_contracts.mjs requires /work/repo
node /work/attach/G5c-in/check_contracts.mjs provides /work/repo
HPW_GPU_SLOTS=1 node tools/qa/gpulock.mjs run -- node tools/qa/g5c_shots.mjs --fix-round --out /work/evidence/g5cf/shots
node tools/ci_brand_grep.mjs
node tools/waterbfs.mjs
python3 /work/evidence/g5cf/check_scope.py
git diff --check
git diff --name-status 5a71e75938c0853124c949429a4ad4bfe546f5cd
```

Focused cuối **43/43**, 0 fail/skip/TODO: giữ đủ 41 tên test G5c và thêm hai test. Bộ test cuối trên source BASE: 40 pass/3 fail, đúng shared CSS, nhãn cũ và callback RAF cũ; không thiếu tên test. Log `focused_base_final.txt`, `focused_final.txt`, đối chiếu `focused_compare.json`. Lượt đầu thiếu archive có 3 skip, cùng các lượt setup thất bại, được giữ riêng; không tính chúng là đạt. Provides 5/5, REQUIRES 15/15; waterbfs đủ 5 đích; diff-check và scope đạt. Không chạy lại full client/server cho vòng art/CSS/nhãn này; số full-suite G5c phía trên là lịch sử, không phải kết quả G5cF.

Một Chromium do game-shot sở hữu, qua gpulock; bốn ảnh đã xem, không thêm phiên/ảnh. `shots/shots.json` giữ đo DOM/CSS, các assertion và trace riêng gzip. Viewport portrait vẫn 390×844 để đo thật; bitmap lưu thu về 250×540. Các ảnh còn lại 960×540 và 844×390.

| Ảnh trong `shots/images/` | Nội dung | Mũ → socket đầu | Overlap / gap nhỏ nhất |
|---|---|---:|---:|
| `xe-pc-helmet-poncho.png` | Đã đưa mũ/áo mưa, trước boarding, ngày | 0 m | 0 / 8 px |
| `xe-phone-boarded.png` | Mũ/áo mưa sau boarding, đêm, reduced motion | 0 m | 0 / 8 px |
| `taxi-phone-idle.png` | Dot nghỉ và nhãn “Bật đồng hồ” | — | 0 / 8 px |
| `taxi-landscape-running.png` | Dot xanh đang chạy, tay trái, đêm | — | 0 / 8 px |

Assertion chạy ngay sau bước **Đưa mũ**: `given`, `visible`, parent đúng socket thuộc `Head`, khoảng cách world ≤0.15 m. Cả hai lần đo là **0 m**; sau boarding vẫn 0 m. Neo dùng để chấm là socket fit trên đầu của `js/helmet.js`, không phải gốc bone tại chân đầu. Để đối chiếu rõ ràng, JSON cũng ghi `headBoneDistanceM≈0.155539 m` tới gốc bone và scale fit thế giới `[0.111599, 0.112000, 0.140808]`. Caption che một phần đầu ở ảnh PC; ảnh portrait cho thấy mũ đội trên đầu. Quy tắc fitting không bị dịch chỉ để đạt assertion.

Browser xác nhận glass 40×64, font drops 22 px/line-height 22 px, bóng và màu alert của từng theme; transition .3/.2s, cả setting và media reduced-motion đều về 0s. Cả hai nhãn đầy đủ có probe typography tạm trong nút thật 56×56, fits=true; “Bật đồng hồ” xuất hiện sau boarding thật, “Tắt đồng hồ” được test qua arrival trong Node. Probe clone tháo đồng bộ, không đổi state/ảnh chuyến. Mười rendered mount/dispose cycles: mọi lease/DOM/style/owned resource về 0, scene 8 node, vehicle pool 2; memory geometry11/texture4 ổn định. Stage: 0 pageerror, 0 console error, 0 request lỗi; `functionalPass=true`. Đây là art/layout và partial logs, không phải chạy lại bốn chuyến hoàn chỉnh hoặc chứng minh G2 payment/G14 thật.

**Lỗi lượt browser được giữ nguyên:** shooter tổng exit1 / `pass=false`, dù stage đạt. Sau khi resume world, hai callback đang giữ hàm RAF tạm gọi lại global state đã bị xóa, gây `Cannot read properties of undefined (reading 'callbacks')` trong helper. Đã sửa shooter bằng closure còn sống sau resume, chuyển tiếp về RAF gốc và cleanup idempotent. `raf_baseline_reproduction.json` tái hiện lỗi từ đúng source BASE; regression cuối thực thi đúng callback browser, gồm tham chiếu giữ lại và cleanup lần hai, đạt. Sửa cleanup này thực hiện sau khi phiên duy nhất đã đóng: **chưa có browser rerun cho cleanup mới**. Giữ nguyên JSON lỗi, không đổi cờ pass thành xanh. Hash art runtime/CSS/stage trùng thời điểm chụp; `scope.json` ghi riêng delta shooter/test sau ảnh.

World vào game TIER1/SwiftShader, Chromium156, không HTTP404, không request JS/GLB lỗi ở lần cuối; một N1 fetch hủy rồi tải lại thành công được giữ trong log. Stock diag dùng cùng world, nguyên assertions, exit1 do thiếu committed `audit/herokit_keep_v1.json`; subset live không thay cổng này. Không có chứng nhận GPU/perf. Brand gate BASE/cuối cùng một hit kế thừa `js/gfx/profile.js:4`, 77 allowed/0 stale; scan file thay đổi 0 hit. Raw gate logs, source hashes, name-status, scope và self-review nằm trong `/work/evidence/g5cf/`.

### FOLLOWUP / giới hạn còn lại

- **FOLLOWUP — ngoài allowlist:** G5a flag-off parity ở `tests/v2/g5a_frame.test.mjs:127` ghim nguyên byte `js/ride.js` với archive trước seam. Giữ nguyên frame/test/ride; kiểm tra G5cF với BASE đã có seam không giải quyết gate lịch sử này.
- **FOLLOWUP — ngoài allowlist:** key-hint “E Đưa mũ” của frame G5a vẫn cũ, thấy trong ảnh PC; chủ frame cần cập nhật theo action.
- Host cần kiểm lại cleanup RAF đã sửa, stock diagnostic khi có audit, brand gate kế thừa và các cổng tích hợp G5g/I1 đã nêu ở báo cáo gốc. Không có yêu cầu thêm vòng hộp.

Sáu mục sửa art/CSS/nhãn đạt kiểm chứng trong phạm vi; chưa nâng kết quả tổng thành GO vì lượt helper thực tế đỏ và các gate kế thừa còn mở. Mọi tệp thay đổi thuộc allowlist G5c; KNOWLEDGE chỉ nối thêm một section.

STATUS: PARTIAL

### Ghi chú sau duyệt G5cF
- Áo mưa fixture thu nhỏ 0,55×0,7 m, tâm vai y≈1,45, gấu ≈0,9 m (vẫn 32 tam giác).
- `headBoneDistanceM` ≈ 0,1555 m tới gốc xương Head (>0,15 m); `distanceM`=0 là so với ổ cắm đầu, chấp nhận theo spec 'head anchor'.
- g5c_shots.mjs --fix-round chưa chạy lại trên trình duyệt sau sửa RAF: FOLLOWUP chạy dưới gpulock.
