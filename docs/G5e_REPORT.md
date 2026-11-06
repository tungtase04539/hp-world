# G5e — dự đoán chi phí vận hành, hiệu ứng xe và fuel chip

Ngày: 2026-11-06. BASE: `c89b4c0` (archive root; G9r đã merge trước lượt). Input checksum: `/work/evidence/g5e/attachment_checks.txt`; provenance: `/work/evidence/g5e/input_provenance.json`.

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

Evidence and validation:

- `requires.txt`, `provides.txt`: all required upstream and G5e exports pass.
- `focused_client_05.txt`: 9/9 G5e tests pass, including real SoloStore/wallet retry, ACK clamp, stale vehicle switch, hook preservation, effect restore, G15 provider shape, failed refill and no local credit.
- `focused_server_02.txt`: 1/1 real PGlite online/solo parity test passes after migration 240. It covers licence/purchase, all four kinds, grid use/bumps/clamps, replay/conflict, partial/fill fuel, paid/free repair, driver/ownership/invalid input, wallet floor and real overlay ACK retry/refill.
- `shots/summary.json`: standalone initial chip cases pass 5/5 with no page/console errors; `shots_final/summary.json` is the helper-owned game/stock-diag run. Screenshots cover PC/phone, day/night, normal/weak/stalled/empty/failed refill and VI/EN. Chromium is SwiftShader CPU and is functional evidence only.
- `brand_changed.txt`: changed files exit 0. Global brand grep retains the inherited technical device-name hit at `js/gfx/profile.js:4`; no new brand hit.
- `client_base.txt`: baseline complete with 4,014 tests, 3,860 pass, 16 fail, 1 cancelled, 129 skipped, 8 TODO; failing names are inherited and listed in the evidence log. Initial unbounded run was stopped after `interior_lifecycle` hung; it is retained as `client_base_unbounded.txt`.
- `server_base.txt`: baseline is run serially with the required command; final counts and any inherited names are copied here when the process exits. No G5e test files or product modules were present when the baseline command expanded its test list.

Known integration limits: G5e does not import from the default boot path. I1 must bind `fuelTank.refill` to the G15 `/v1/world/buy` fuel port, pass the selected object/class and stable request ID, and unregister the provider on dispose. G15 must call `refill(missingKm())` once per activation. The existing stock diag needs a world page; standalone chip pages cannot satisfy `__hp` readiness. The box cannot prove GPU/performance; host GPU review remains required. G9r table ownership and values are reported above; APPROACH_G5 defaults remain owner questions where G9r has not made them authoritative.

STATUS: PARTIAL: core runtime and focused checks pass; final helper chip matrix, full-suite classification and inherited stock-diag input remain open.
