# G5e — dự đoán chi phí vận hành, hiệu ứng xe và fuel chip

Ngày cập nhật G5eFU: 2026-11-06. BASE là bản nội dung snapshot noibo nguyên trạng được chép vào `/work/base` trước sửa; không dùng ancestry hoặc ID commit. Điều kiện đầu vào và SHA-256 lưu tại `/work/evidence/g5e_fu/baseline_manifest.json`. Phụ thuộc và asset lite do hộp cung cấp, không cài thêm.

G5e thêm ba module runtime và các test/QA mới trong allowlist. `running.js` chỉ làm adapter cho reducer G9r: `applyUse(state, use, kindRow, defaults)` trả vehicle dự đoán từ `applyVehicleUse`; `fuelCostPerKm(kind, tables)` đọc `tables.economy.living.fuelPerKm[tables.running.fuelRateKind[kind]]`; `repairCost(state, kindRow, defaults[, at])` trả số tiền từ `repairQuote`; `runningEffects(state, defaults)` trả `{accelMul, stalled, pushSpeedMs}` từ `vehicleRunning`. Không có công thức hao mòn, nhiên liệu hoặc sửa chữa thứ hai trong module này.

`createVehicleState({backend, clock, tables, defaults, kindRows, state, requestId})` giữ authoritative row và pending delta theo `vehicleId`. Nó chỉ chọn xe fleet-owned (`vehicle.*`, hoặc `owned/fleetOwned:true`), nối `v2onBump` mà vẫn gọi hook cũ, đếm va chạm trên `bumpMinSpeedMs`, flush sau 60 giây driving hoặc dismount, giữ batch/requestId khi backend lỗi, giới hạn một request in-flight, bỏ phần clamp đã gửi sau ACK và tái áp dụng phần quan sát sau lúc gửi. Phản hồi cũ của xe trước không ghi đè xe mới. `fuelTank` có đúng `{vehicleClass(), missingKm(), refill(km)}`; refill chờ báo sử dụng, gọi injected `fuel` đúng một lần cho mỗi intent, nhận `tank_full` như no-op thành công và không cộng xăng local khi lỗi.

`mountFuelChip(host, ports)` tạo chip HUD nhỏ dùng các style UI3 sẵn có, hiển thị nhiên liệu, condition và chữ `Bình thường/Yếu/Chết máy/Hết nhiên liệu` (VI/EN), có hai nút accessible `Đổ xăng/Sửa xe`, giữ thông báo lỗi và dọn listener/DOM khi dispose. G15/I1 vẫn sở hữu station/route; chip không đăng ký route, không trừ ví và không reset repair.

G9r values used by G5e:

| Value | G9r table / provenance |
|---|---|
| tank | motorbike 120, ba_gac 120, car 300, small_truck 300 km; `content/v2/fleet_running.json` |
| rates | motorbike 1,000; car 2,500; small_truck 4,000 đ/km from `economy.json`; ba_gac maps motorbike; container tractor/job vehicle is player-cost 0 by injection/exemption |
| wear | 0.5/km + 2/bump; G9r `applyVehicleUse`, APPROACH_G5 §5.9 proposal accepted by G9 |
| bump threshold | 4 m/s; G9r table `bumpMinSpeedMs` |
| repair | 600 đ/condition point, capped at economy repair 60,000; free once per VN day below stall threshold; G9r `repairQuote` |
| thresholds | weak `<30`, stall `<10` or fuel `<=0`; G9r `vehicleRunning` |
| effects | weak accel multiplier 0.7, push speed 1.2 m/s; injected APPROACH_G5 defaults |
| report limits | intent km/bumps 0..1000; G9r acceptance clamp uses table speed slack/window/max values |

The G9r authoritative reply shapes exercised are `report_use` with `use:{km,bumps,clampedKm,clampedBumps}`, `fuel` with `fuel:{km,amount}`, and `repair` with `repair:{points,amount,free}`. All replies include `{ok,action,requestId,vehicleId,amount,state}`. State rows include fuel, condition, odometerM, wearCarry, usedAt and range; `state.running` includes tank/weak/stall thresholds. G5e does not debit report use or refill locally. Errors tested include `tank_full`, `insufficient_funds`, `vehicle_not_owned`, `driver_active`, `idempotency_conflict` and malformed input.

G5eFU chỉ thay test nội dung flag-off và ba chuỗi inline `cssText` trong fuel chip. Test không gọi child process/Git, không ghim byte của các file do I1 sở hữu. Nó kiểm cả hai chiều import: bốn file boot không import G5e, và ba module G5e không import `main.js`, `vehicles.js`, `ride.js`; grep `innerHTML/fetch/localStorage/setInterval` vẫn giữ. Label, status và cả hai nút cùng có `padding-left:0` inline, kiểm ngay sau refill thất bại trong test DOM hiện có. Không thêm test case hoặc Provides mới; byte ngoài các chuỗi style runtime không đổi.

Lệnh full suite được chạy tuần tự theo thứ tự client base → server base → server final → client final, mỗi lượt `--test-concurrency=1`, timeout 120.000 ms cho từng test:

```sh
node --import ./tests/net/register.mjs --test --test-reporter=tap --test-concurrency=1 --test-timeout=120000 tests/*.test.mjs tests/net/*.test.mjs tests/v2/*.test.mjs
(cd server && node --test --test-reporter=tap --test-concurrency=1 --test-timeout=120000 test/*.test.js)
```

Client BASE đã kết thúc: **4.296 tests = 4.143 pass + 18 fail + 1 cancelled + 126 skipped + 8 TODO**, exit 1. Mười sáu lỗi assertion dưới đây và hai lỗi migration pin hiện diện ngay trên snapshot nguyên trạng; số đo mới không phải bảng 16 lỗi/4.014 test lịch sử. Timeout `interior_lifecycle` là cancelled riêng, không gộp vào 18 fail. Các nhóm nested khác không nằm trong lệnh full client đã quy định của G5e. Log TAP/exit code và đối chiếu theo tên test nằm ở `/work/evidence/g5e_fu/`.

| Tên test client lỗi trên BASE | Nguồn |
|---|---|
| J5 corridor sites, all placement records and total TIER 1 triangles retain the base contract | `tests/a9_trees.test.mjs` |
| all shipped VI/EN keys and text are complete and intact | `tests/d5_brand.test.mjs` |
| E10 every pinned Git, host or box input declares its environment contract | `tests/e10_hermetic_census.test.mjs` |
| E15 allowed shader statements are pinned; interfaces and texture reads equal base | `tests/e15_vehicle_lamps.test.mjs` |
| E3b A: toàn bộ hero keep có số phận, không còn mất không giải thích | `tests/e3b_buildings.test.mjs` |
| X0aF parity refuses mismatched noise tier, MSAA, state and incomplete captures | `tests/gfx_capture_gate.test.mjs` |
| X0a all static shader targets exist | `tests/gfx_patch_audit.test.mjs` |
| every J11 CSS rule excludes the desktop HUD | `tests/j11_phone_fit.test.mjs` |
| two generator runs produce byte-identical checked-in outputs | `tests/j12b_spots.test.mjs` |
| temporary offline poll preserves the room; expired presence rejoins through authority | `tests/net/interior_lifecycle.test.mjs` |
| revoked access closes the room and never rejoins; account changes cannot restore it | `tests/net/interior_lifecycle.test.mjs` |
| an obsolete poll cannot replace a newly joined room | `tests/net/interior_lifecycle.test.mjs` |
| E3 scope: export and road-index contracts remain local | `tests/net/traffic_cd12c_mapdata_scope.test.mjs` |
| G3a boot import graph and flag decision retain reviewed base bytes outside the explicit dormant allowlist | `tests/v2/g3a_isolation.test.mjs` |
| G3c leaves dormant G3a files byte-identical to the delivered baseline | `tests/v2/g3c_isolation.test.mjs` |
| G3c stage rectangles: portrait gauges, four bracket labels, predictor and controls never overlap | `tests/v2/g3c_layout.test.mjs` |
| migration 220: public, twice, prefix isolation, origins, constraints, cascade and RLS | `tests/v2/migration_220.test.mjs`; 240 !== 232 |
| migration 220: game, twice, prefix isolation, origins, constraints, cascade and RLS | `tests/v2/migration_220.test.mjs`; 240 !== 232 |

Cancelled riêng: `a join waits for an outstanding leave instead of being deleted by its late response` (`testTimeoutFailure`, 120.000 ms). Không tính skipped/TODO/cancelled là pass.

Server BASE đã kết thúc: **1.853 tests = 1.825 pass + 12 fail + 16 skipped**, 0 cancelled/TODO, exit 1; thời gian summary 4.666.728 ms (khoảng 77,8 phút). Đây là full suite tới test cuối, vượt mốc dừng khoảng 560 của lượt trước. Số đo mới khác lỗi F2 lịch sử: `F2: OPS1 catalog stays byte-identical and unknown kinds fold to ops` PASS; SHA-256 catalog khớp pin `e1d00e9e1126a2f7e77bb0749f77c3112b854b5f737a4444d50e4753cdcdc196`.

| Tên test server lỗi trên BASE | Nguồn |
|---|---|
| G3g real log → per-round ledger/XP/event; one remaining real member; restart and new reqId never repay | `server/test/jobs4_port_service.test.js` |
| G3g authority AFK and u18 limit at start/submit/finalization; u18 boosts only XP | `server/test/jobs4_port_service.test.js` |
| G3g real replay uses jobs3 + jobs4 daily income and own G2 completed-job minutes | `server/test/jobs4_port_service.test.js` |
| G3g two service instances race start/submit/finalize; transaction rollback leaves no half-pay | `server/test/jobs4_port_service.test.js` |
| G3g G2 expiry races two finalizers; terminal receipt repairs expired/cancelled placeholders once | `server/test/jobs4_port_service.test.js` |
| G3g emission rejection or async failure cannot roll back the committed round | `server/test/jobs4_port_service.test.js` |
| G3g real UNLOAD lashing incompatibility stays invalid and never creates a second boc_xep payout | `server/test/jobs4_port_service.test.js` |
| G3g two live valid roles get per-member actual device bonus for distinct/duplicate/unknown devices | `server/test/jobs4_port_service.test.js` |
| /probe answers PING, closes on anything else, enforces the per-socket limits | `server/test/ops_netprobe.test.js` |
| speed: < 1 ms per message (p99), deterministic | `server/test/safety_filter.test.js` |
| G21 migration 233: public, idempotence, RLS, C2 and constraints | `server/test/v2_migrate_schema.test.js` |
| G21 migration 233: game, idempotence, RLS, C2 and constraints | `server/test/v2_migrate_schema.test.js` |

`server_base_failures.json` giữ diagnostic của cả 12 tên. Các tên này chỉ được gọi là kế thừa ở candidate sau khi đối chiếu log candidate theo cùng tên; số base không được chép thành kết quả final. Cờ `--test-timeout=120000` dùng trong cả bốn lệnh; hai phép G21 crash/resume chạy CPU lâu hơn mốc 120 giây trước khi Node trả kết quả, giữ nguyên trong TAP.

- Chip độc lập: `chip_no_git.tap` đạt 2/2, exit 0 với PATH rỗng, cây bản sao không có `.git` ở bất kỳ thư mục cha nào; `chip_no_git.json` ghi lệnh và hash các bản sao nội dung.
- REQUIRES 13/13, Provides 6/6: chạy `node /work/attach/G5e-in/check_contracts.mjs requires|provides /work/repo` và cùng checker trên `/work/base`; output khớp. Không thay hợp đồng G5e.
- `runtime_style_only.json`: chỉ ba hậu tố `;padding-left:0` trong chuỗi `.style.cssText`, giữ nguyên CRLF và mọi byte runtime còn lại.
- Brand CLI trên cây chỉ chứa file sửa: `node tools/ci_brand_grep.mjs --root /work/evidence/g5e_fu/brand_scope --allow /work/evidence/g5e_fu/brand_scope_allow.json --baseline /work/evidence/g5e_fu/brand_scope_baseline.json` đạt 0 hit/0 stale, exit 0 (`brand_changed_cli.txt`). Scanner export kiểm cả file test đạt 0 hit (`brand_changed.txt`). Global CLI exit 1 với đúng hit kỹ thuật kế thừa `js/gfx/profile.js:4`; không sửa ngoài phạm vi.
- Focused client `node --test --test-reporter=tap --test-concurrency=1 --test-timeout=120000 tests/v2/g5e_*.test.mjs`: **10/10 pass**, exit 0. Focused server cùng flags với `test/g5_running_parity.test.js`: **1/1 pass**, exit 0. Không skip/TODO/cancelled (`focused_client.tap`, `focused_server.tap`). Chụp lại `g5e_shots.mjs` không bắt buộc theo đề; kiểm inline assertion thay cho chụp lại task 5.
- Preflight stock diag base/final giống nhau (`herokit_base.json`, `herokit_final.json`): **721/721 hero khớp**, hash `a101a2dc`; `checkHerokit()` chỉ báo thiếu `audit/herokit_keep_v1.json` do snapshot được đóng gói `--exclude audit`, không do G5e. `diag_excluded_preflight.txt` giữ lỗi thật trên cây không audit/Git. Các thử CLI port 0 dừng ở `ERR_UNSAFE_PORT` trước world (`diag_stock_direct.txt`, `diag_excluded_stock.txt`), không coi là stock-diag PASS hoặc live assertions đã hoàn tất.

Giới hạn tích hợp: I1 vẫn sở hữu nối `fuelTank.refill` tới backend G9 qua cổng fuel G15, lựa chọn object/class, request ID và unregister khi dispose. G15 gọi `refill(missingKm())` một lần mỗi activation. G9r vẫn sở hữu bảng và authority; `.7` weak acceleration và `1.2 m/s` push speed là APPROACH_G5 defaults được inject. Chromium trong hộp là SwiftShader/CPU: chỉ chứng minh chức năng/hình ảnh, không chứng minh FPS, thời gian khung, draw-call hoặc GPU thật.


G5eFU candidate — tiến độ cuối (2026-11-06T19:20:34.794016+00:00):

| Lượt | Hoàn tất | Test cuối đã ghi | Summary |
|---|---|---|---|
| server final | Chưa | 1665 — G21 public: killed run blocks writes, explicit stale recovery preserves receipts | Chưa có summary; không suy số pass/fail |
| client final | Chưa | Chưa bắt đầu | Chưa có summary; không suy số pass/fail |

So sánh theo tên mới chỉ áp dụng phần đã ghi: server có 9 lỗi đã gặp ở BASE và 1 tên chưa gặp ở BASE. client có 0 lỗi đã gặp ở BASE và 0 tên chưa gặp ở BASE. 

Chênh lệch server chưa phân loại: `G11FUFU ride uses earnedToday from shared ledger and persists only the capped wage`. Diagnostic: `wallet_ledger_amount_check` (23514) tại `server/test/services_v2_engine.test.js:216`; BASE cùng tên PASS. Không sửa G11/runtime ngoài phạm vi và không gọi là inherited khi chưa tái hiện. `candidate_progress.json` giữ tên lá, bỏ aggregate `subtestsFailed` để không đếm đôi.

E1: PASS (focused 10/10 + parity 1/1); E2: PASS (không Git, không .git); E3: FAIL (candidate suites chưa hoàn tất, chưa chứng minh 0 lỗi mới); E4: PASS (REQUIRES 13/13, Provides 6/6, brand phần sửa 0 hit, allowlist đúng, evidence và report trung thực). Water BFS 5/5, exit0.

Giới hạn lượt chạy: baseline client 27,6 phút và server 77,8 phút, hai lệnh candidate giữ serial. Không lấy số baseline làm số final, không dùng skip/TODO/cancelled làm pass.

STATUS: PARTIAL: candidate suites chưa hoàn tất; còn tên lỗi server chưa tái hiện trên BASE, chưa đạt 0 lỗi mới.
