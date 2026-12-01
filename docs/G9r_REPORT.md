# G9r — chi phí vận hành đội xe

Ngày: 2026-11-06. BASE (snapshot một commit, lấy bằng `git rev-list --max-parents=0 HEAD`): `4960478547188a221fa2d852c18c39264a66e2ff`. Đã đọc `/work/attach/primer/PROJECT_PRIMER.md` trước mọi thao tác; dùng chỉ dẫn của việc khi primer cũ khác cây thực tế. Làm một tác tử, không cài phụ thuộc, không đổi route/UI hoặc tệp ngoài allowlist. Bằng chứng: `/work/evidence/g9r/`.

## Hợp đồng và hành vi

G9 giữ thẩm quyền nhiên liệu, tình trạng xe và mọi khoản chi qua ledger/wallet đang có. Thêm bảng `content/v2/fleet_running.json` đúng nội dung và thứ tự khóa được giao. `loadFleetTables()` và tải bảng solo của phone đặt bảng này vào `tables.running`.

Các export thuần đều đóng băng hàm và dữ liệu trả về:

```js
validateRunningTable(running, tables)
// true | {ok:false, code:'invalid_running_table'}
vehicleRunning(v, tables)
// {tankKm, rangeKm, fuelPct, condition, weak, stalled}
applyVehicleUse(v, {km, bumps}, tables)
// {vehicle: {...v, fuel, condition, wearCarry, odometerM}, accepted:{km, bumps}}
fuelQuote(v, km, tables)
// {km, amount} — amount dương là giá mua
repairQuote(v, s, tables, at)
// {points, amount, free}
validateFleetIntent(body)
// Bản sao có khóa sắp xếp, đóng băng | {ok:false, code:'bad_request', status:400}
applyFleet(input, body, {tables, now, transportLevel})
// {ok:true, state, amount, source, vehicleId, ...detail}
fleetView(s, tables, balance, transportLevel)
```

`detail` chỉ chứa đúng một trong các khối sau với hành động tương ứng:

```js
{use: {km, bumps, clampedKm, clampedBumps}}
{fuel: {km, amount}}
{repair: {points, amount, free}}
```

Reply của **cả hai adapter và receipt bền** là `{ok, action, requestId, vehicleId, amount, state, ...detail}`; không lan truyền `source` hoặc trường nội bộ khác. Hai adapter dùng cùng biểu thức lọc đúng ba khóa `use`/`fuel`/`repair`. Transition và reply dùng số tiền âm khi chi, 0 khi báo sử dụng/sửa miễn phí; sửa miễn phí không tạo ledger. Replay trả lại snapshot receipt cũ cả sau khi clock/wallet thay đổi, không thêm ledger/fact. Khoá tài khoản, thứ tự transaction, receipt intent, ledger key SHA-256 và fact sau commit giữ nguyên.

`fuel` cho phép `km` vắng mặt hoặc số hữu hạn `(0,1000]`. `repair` không nhận `km`. `report_use` bắt buộc cả số hữu hạn `km` trong `[0,1000]` và số nguyên `bumps` trong `[0,1000]`. Từ chối mọi khóa dư/sai kiểu bằng 400. Thiếu `running` trả 501 cho cả ba intent hợp lệ; bảng sai trả 503 `invalid_running_table`; kiểm giấy phép/quyền sở hữu và `driver_active` vẫn áp dụng.

Nhiên liệu là quãng đường km còn lại. `rangeKm=max(0,fuel)`; phần trăm hiển thị `min(100,rangeKm/tankKm*100)` giữ ý nghĩa khi chủ dự án giảm dung tích bảng bên dưới lượng xăng đã có. `weak` dùng `<30`, `stalled` dùng `<10` hoặc hết xăng; không cản báo sử dụng khi xe hỏng/hết xăng ngoài các điều kiện được giao. Dùng công thức carry/floor và odometer làm tròn từng báo cáo sang mét đúng đề. Báo cáo làm tròn km tới ba chữ số, chặn theo cửa sổ/tốc độ và trần bảng; chuẩn hoá số 0 âm về 0 để JSON receipt và solo replay deep-equal. Không trừ thêm nhiên liệu/tiền ở adapter.

`initialFleet` thêm `freeRepairDay:null`. Đọc save cũ chuẩn hoá `odometerM=0`, `wearCarry=0`, `usedAt=null`, `freeRepairDay=null`; không tự đổ xăng cho save solo cũ. Xe mua mới bắt đầu đầy bình khi có bảng, 0 khi thiếu bảng. View giữ khóa cũ, thêm `running:{tankKm,weakBelow,stallBelow}|null`; từng xe thêm ba trường bền mới và `range` khi có bảng. `freeRepairDay` nằm trong state bền, không thêm trường này vào view ngoài hợp đồng.

Migration 240 chỉ thêm cột trên bảng G9 hiện hữu: `odometer_m bigint`, `wear_carry numeric`, `used_at timestamptz`, `free_repair_day date`; có `IF NOT EXISTS`, CHECK odometer không âm/carry hữu hạn `[0,1)`, không thêm CHECK trần nhiên liệu. RLS cũ giữ nguyên. Backfill một lần nhờ receipt migration chỉ đổ đầy dòng `fuel=0 AND odometer_m=0`: trước G9r không có hành động đổ xăng hoạt động. Test đối chiếu trực tiếp các hằng SQL 120/300 với JSON và chạy lại cả migrate lẫn SQL.

## Số liệu, nguồn và câu hỏi chủ dự án

| Tham số | Giá trị | Nguồn |
|---|---|---|
| Giá xăng motorbike / car / small_truck | 1.000 / 2.500 / 4.000 đ/km | `economy.living.fuelPerKm`; đọc bảng, không chép vào runtime |
| Giá xăng ba_gac | ánh xạ motorbike | DEFAULT APPROACH_G5 §5.9 |
| Bình motorbike | 120 km | GDD §6.4/§7, xấp xỉ 120 |
| Bình ba_gac / car / small_truck | 120 / 300 / 300 km | DEFAULT APPROACH_G5 §5.9 |
| Hao mòn | 0,5 điểm/km + 2 điểm/va chạm | DEFAULT APPROACH_G5 §5.9 |
| Ngưỡng tốc độ va chạm | 4 m/s | DEFAULT `bumpMinSpeedMs`; bảng công bố, G9r không nhận tốc độ để tự phân loại va chạm |
| Giá sửa mỗi điểm | 600 đ | DEFAULT APPROACH_G5 §5.9 |
| Trần giá sửa | 60.000 đ | GDD dải 0–60.000; runtime đọc `economy.living.repair[1]` |
| Yếu / chết máy | tình trạng `<30` / `<10` | GDD §6.4/§7 |
| Sửa miễn phí | 1 lần/tài khoản/ngày VN khi `<10` | GDD; bộ đếm ngày UTC+7 qua `vnDay` |
| Speed key | motorbike→moto, ba_gac→ba_gac, car→car, small_truck→small_truck | ánh xạ bảng; tốc độ đọc `SPEED` chỉ đọc |
| Nới tốc độ báo cáo | 1,2 | DEFAULT kỹ thuật G9r |
| Cửa sổ đầu / tối đa | 600 / 3.600 giây | DEFAULT kỹ thuật G9r |
| Trần báo cáo nhận | 100 km / 50 va chạm | DEFAULT kỹ thuật G9r |
| Biên intent | km tối đa 1.000; bumps nguyên tối đa 1.000; nhiên liệu km >0 | Hợp đồng kỹ thuật G9r |
| Độ lượng tử báo cáo / đồng hồ | 0,001 km / 1 m, 1.000 m/km | Hợp đồng kỹ thuật G9r |
| Scale và tương thích | condition tối đa 100; odo/carry 0, thời điểm/ngày null | Hợp đồng hiện hữu + tương thích G9r |
| Metadata | version 1, owner G9 | Hợp đồng bảng G9r |

Câu hỏi chủ dự án (đã dùng quyết định đề giao, không chờ duyệt):

1. Xe mua mới **đầy bình**; backfill DB cũng cấp đầy cho dòng chưa dùng/không xăng. Có giữ chính sách cấp nhiên liệu này và sự khác biệt với solo cũ được giữ nguyên xăng?
2. “Free tow” hiện là **sửa tình trạng/carry**, không có dịch chuyển hoặc đổ xăng. Chủ dự án cần chốt nghĩa cứu hộ rộng hơn ở gói khác.
3. Xác nhận mọi DEFAULT dung tích: ba_gac 120, car 300, small_truck 300 km; motorbike khoảng 120 có nguồn GDD.
4. Xác nhận DEFAULT hao mòn 0,5/km, 2/va chạm, ngưỡng va chạm 4 m/s, giá sửa 600/điểm và ánh xạ ba_gac trả giá motorbike. G9 chỉ nhận số va chạm đã báo; không chứng thực điều kiện tốc độ va chạm.
5. Xác nhận toàn bộ DEFAULT kỹ thuật: slack 1,2; cửa sổ đầu 600s/tối đa 3.600s; nhận tối đa 100km/50 va chạm. Biên intent 1.000km/1.000 va chạm và làm tròn 0,001km là hợp đồng đề; không thêm tham số runtime khác. Test trần 100km dùng riêng slack fixture=10, vì tốc độ/cửa sổ gốc luôn giới hạn trước 100km.
6. **Giới hạn tin cậy khai thiếu:** cửa sổ/tốc độ chỉ chặn khai quá, không chứng minh quãng đường/va chạm thật. G5e/G5g phải đối soát khối giá trị đã nhận; vị trí/tốc độ thực và gian lận khai thiếu không nằm trong G9r.
7. Giữ phần trăm view chặn ở 100 khi dữ liệu xăng cũ vượt dung tích mới? Đây chỉ là cách hiển thị; nhiên liệu không bị cắt theo bình và SQL không có trần.

## Kiểm chứng và phạm vi

REQUIRES trên BASE: 10/10 PASS (`requires.txt`). Provides trên cây làm việc: 10/10 PASS (`provides.txt`). File mới đều đỏ trên BASE khi chỉ chép hai test mới: `base_fail.txt` ghi 0 pass / 16 fail; các bản test chép sang BASE giống từng byte. Dòng lỗi mẫu (log đầy đủ giữ trong bằng chứng):

```text
not ok 1 - G9r migration 240: real migrate twice, partial-DDL retry, selective backfill, constants, CHECKs and existing RLS
  error: "ENOENT: no such file or directory, open '/work/base/server/src/db/migrations/240_fleet_running.sql'"
  code: 'ENOENT'
not ok 2 - G9r report_use: exact grid for distance, bumps, fractional carry, first/repeated windows and both clamps
not ok 3 - G9r driver_active and ownership/licence checks reject report_use without effects
not ok 4 - G9r fuel: full new tanks, partial/full quotes for every rate, tank_full and durable replay/conflict
# tests 16
# pass 0
# fail 16
```

Base-red witness (`base_witness.txt`): online=solo `report_use` đủ `km:1,bumps:0` trả 400; bản chỉ vehicle/request trả 501. Candidate (`candidate_witness.txt`): online=solo nhận 1 km, amount 0, fuel 119, condition 100, wearCarry 0,5, odometerM 1.000, usedAt đúng clock.

Kiểm tập trung client 26/26, server/flag-off 11/11, không skip. `g9r_parity.test.mjs` tải PGlite được trực tiếp qua `server/src/db/db.js`, nên **cả hai nửa nằm trong test client**, không dùng fixture JSON. Chuỗi parity thực hiện 38 bước với ví/DB/reducer thật; so deep-equal toàn reply, view, ba khối chi tiết, receipt JSON, số dư từng bước, số ledger/fact và ngày sửa bền. Có restart, replay sau đổi ngày/số dư, số 0 âm, driver_active, paid/free repair và thiếu tiền rollback.

Thay đổi duy nhất ở test cũ `tests/v2/g9_fleet.test.mjs`: dòng BASE 62 thành dòng 62–63. Dòng 62 tạo adapter với `running:undefined` để tiếp tục chứng minh đúng 501 khi thiếu capability; dòng 63 giữ nguyên assert message/status, bổ sung `km:0,bumps:0` riêng report_use vì intent mới bắt buộc hai trường đó. Không xóa/yếu assertion, không đổi kỳ vọng synthetic xe passive ở dòng 140 (không phải row mua xe).

Đã hoàn tất full client với cùng lệnh glob/preload/reporter/concurrency của acceptance, bổ sung `--test-timeout=120000` ở cả hai phía vì lượt BASE không giới hạn treo tại `tests/net/interior_lifecycle.test.mjs` (`client_base_unbounded.txt`). Log cuối: `client_base.txt` / `client_final.txt`; giữ nguyên toàn bộ lỗi/TODO/skip. Không sửa tệp ngoài phạm vi để xử lý lỗi nền.

| Client | tests | pass | fail | cancelled | skip | TODO |
|---|---:|---:|---:|---:|---:|---:|
| BASE | 3.838 | 3.681 | 19 | 1 | 129 | 8 |
| G9r | 3.846 | 3.688 | 20 | 1 | 129 | 8 |

Khác biệt thô chịu ảnh hưởng cổng18270 khi hai lượt bắt đầu đồng thời. Ba file XB10a chạy lại **lần lượt** trên hai cây đều18/18 (`xb10_base_serial.txt`, `xb10_final_serial.txt`). Tất cả21 dòng not-ok/cancelled của candidate được đối chiếu: cùng tên đã đỏ trên BASE hoặc PASS trên cả hai cây khi bỏ xung đột cổng; `client_classified.json` có **0 tên chưa phân loại**. Các thay đổi G9r thêm8 test client, đềuPASS; không có assertion cũ bị nới.

Các file lỗi (gồm cả file chỉ đỏ trên BASE) đều đã chạy lại trên `/work/base`; command đầy đủ ở `client_classify_base.command.txt`, các log riêng dưới đây.

| File hoặc nhóm file | Phân loại / bằng chứng chạy riêng trên BASE và candidate |
|---|---|
| `tests/a9_trees.test.mjs` | Contract J5/corridor không khớp nền; `client_classify_{base,final}.txt` |
| `tests/d5_brand.test.mjs` | Brand nền ở profile; cùng log phân loại |
| `tests/e10_hermetic_census.test.mjs` | Census input ghim chưa đủ khai báo môi trường; cùng log |
| `tests/e15_vehicle_lamps.test.mjs` | Shader pin cũ; cùng log |
| `tests/e3b_buildings.test.mjs` | Thiếu `audit/herokit_keep_v1.json` ở BASE và candidate; cùng log |
| `tests/gfx_capture_gate.test.mjs` | Gate capture/parity cũ; cùng log |
| `tests/gfx_patch_audit.test.mjs` | Static shader target cũ; cùng log |
| `tests/gfx_xb10a_{control,followup,perf}.test.mjs` | Cổng18270;18/18 cả hai phía khi chạy lần lượt, `xb10_*_serial.txt` |
| `tests/j11_phone_fit.test.mjs` | CSS phone baseline; `client_classify_{base,final}.txt` |
| `tests/j12b_spots.test.mjs` | Output generator không byte-identical với dữ liệu đã ghim; cùng log |
| `tests/j13b_ai.test.mjs` | Timing/self-play của chess phụ thuộc tải hộp; đã đỏ trên BASE ở cùng log; không dùng để tối ưu/nhận xét hiệu năng G9r |
| `tests/net/interior_lifecycle.test.mjs` | Hang/cancelled + các lỗi lifecycle cùng tên; `client_remaining_{base,final}.txt` |
| `tests/net/traffic_cd12c_mapdata_scope.test.mjs` | Contract road-index cũ; cùng hai log remaining |
| `tests/v2/g3c_layout.test.mjs` | Cùng portrait-control clipping; `client_classify_g3c_{base,final}.txt` |
| `tests/v2/migration_220.test.mjs` | Cùng hai tên đã đỏ, khác điểm dừng; `client_classify_migration_base.txt` và `client_final.txt`, xem lưu ý dưới |

Full server dùng đúng lệnh acceptance `(cd server && node --test --test-reporter=tap --test-concurrency=1 test/*.test.js)`. BASE đã hoàn tất: 1.672 tests / 1.653 pass / 3 fail / 16 skip, 0 cancelled / 0 TODO. Candidate đã hoàn tất: 1.684 tests / 1.665 pass / 3 fail / 16 skip, 0 cancelled / 0 TODO. Chênh số test bao gồm 8 test G9r mới và việc BASE bị dừng một phần file report_escalation do native SIGTRAP; log candidate giữ toàn bộ file đó. Cả 8 test G9r đều PASS trong full server. Mỗi file đỏ đã được chạy lại trên BASE và candidate:

| File server | Kết quả chạy riêng / phân loại |
|---|---|
| `test/f2_anticheat_port.test.js` | Cùng 6 tests / 5 pass / 1 fail do hash catalog OPS1 cũ; `server_classify_f2_{base,final}.txt` |
| `test/ops_netprobe.test.js` | Cùng 6 tests / 5 pass / 1 fail ở `/probe` per-socket-limit; `server_classify_ops_{base,final}.txt` |
| `test/report_escalation.test.js` | BASE full có crash nativeSIGTRAP, giữ log; chạy riêng 10/10 PASS cả hai, `server_classify_report_{base,final}.txt` |
| `test/safety_filter.test.js` | Candidate full có p99 = 1,044 ms vượt 1 ms; chạy riêng **cùng tên đã đỏ trên BASE** (1,175ms) và candidate(1,375ms), mỗi phía 8 tests / 7 pass / 1 fail; `server_classify_safety_{base,final}.txt` |

Không sửa mã ngoài G9r theo các số timing hoặc crash Wasm trong hộp. `classified_final.json`: full client/server đều complete, **0 tên lỗi candidate chưa phân loại**; từng tên đối chiếu với BASE hoặc cùng file chạy lần lượt sạch trên cả hai cây. Giữ toàn bộ log gốc, không coi retry là xóa lỗi ban đầu. Global brand grep vẫn exit1 giống từng byte với BASE do hit cũ ở `js/gfx/profile.js`; quét mọi tệp thay đổi và phần Knowledge thêm mới có 0 hit / exit 0 (`brand_changed.json`). Simulator economy hai phía exit0, stdout giống từng byte, không đổi output đã track. Không có lượt QA trình duyệt riêng cho G9r vì gói chỉ đổi luật/lưu trữ. Các test nền trong full suite tự tìm được Chromium cài sẵn (khác mô tả hộp); lỗi layout G3c tái hiện nguyên trên cả hai cây. Không dùng những lượt này để kết luận hiệu năng/GPU; đã chuyển phần client còn lại sang chạy lần lượt để chỉ có một trình duyệt hoạt động.

## Lưu ý kiểm migration G0

`tests/v2/migration_220.test.mjs` (denylist, giữ nguyên) có hai test public/game ghim `first.current===231` ở dòng22. Candidate có migration bắt buộc240 nên dừng tại `240 !== 231`. Chạy lại BASE (`client_classify_migration_base.txt`) cho thấy **cùng hai tên đã đỏ**, nhưng ở dòng24: danh sách bảng kỳ vọng chưa có `v2_rep_rank/refresh/visit/vote`. Vì vậy không có tên lỗi mới do pin, nhưng nguyên nhân dừng đã thay đổi và các assert phía sau pin không được thực thi trong lượt candidate. Migration240 được kiểm riêng bằng test mới dùng migrate thật, idempotency/backfill/CHECK/RLS; không thay pin, không che version và không sửa test G0 ngoài allowlist.

## Provides

```text
PASS js/shared/v2/fleet.js :: export\s+const\s+applyVehicleUse\b
PASS js/shared/v2/fleet.js :: export\s+const\s+fuelQuote\b
PASS js/shared/v2/fleet.js :: export\s+const\s+repairQuote\b
PASS js/shared/v2/fleet.js :: export\s+const\s+vehicleRunning\b
PASS js/shared/v2/fleet.js :: export\s+const\s+validateRunningTable\b
PASS content/v2/fleet_running.json :: "owner"\s*:\s*"G9"
PASS server/src/db/migrations/240_fleet_running.sql :: \bodometer_m\b
PASS server/src/game/fleet.js :: \bfleet_running\b
PASS server/src/game/fleet.js :: export\s+function\s+createFleet\b
PASS js/v2/solo/fleet.js :: export\s+function\s+createSoloFleet\b
```

PGlite chứng minh luật, lưu trữ, rollback và receipt trong các transaction thực; không chứng minh khóa hàng khi nhiều kết nối PostgreSQL chạy đồng thời. G9r giữ nguyên mã khóa hiện hữu. Biên kiểm số mặc định dựa vào bản tóm tắt GDD/APPROACH được giao, không nhận là đã đọc tài liệu không gửi vào hộp.

## Tự rà soát cuối

`/work/evidence/g9r/self_review.md` đối chiếu từng acceptance với lệnh và file bằng chứng; `requires.txt`, `provides.txt`, `allowlist.json`, `scope_details.json`, `table_exact.json`, `classified_final.json`, `diff_stat.txt`, `diff_names.txt`, `diff_check.txt`, `final_status.txt` giữ kết quả kiểm. Chỉ 11 tệp trong allowlist thay đổi; Knowledge giữ nguyên byte-prefix BASE và chỉ thêm mục G9r ở cuối. Không có dependency/route/G0/G2/G5/asset/symlink được đưa vào patch. Commit runtime: `697303c`; các commit sau chỉ cập nhật báo cáo/Knowledge. GO theo acceptance đối chiếu BASE; các lỗi nền, skip/TODO, khác nguyên nhân pin migration G0 và giới hạn PGlite đã được ghi đầy đủ ở trên.

STATUS: GO
